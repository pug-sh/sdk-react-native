# @pug-sh/react-native developer tasks. `make check` is the definition of done on a Mac with the JDK
# and the Swift tools; CI runs the same targets split across runners.

.PHONY: sync-protos proto-latest check-proto-pin protos typed-events check-codegen codegen test-jvm vendor-ios \
  check-ios-vendor test-swift lint-dashes check-pack typecheck-example ci-js check

.NOTPARALLEL:

# The BSR module and the commit proto/ is vendored from: the pin of sdk-android and sdk-ios, whose
# runtimes this package bridges, so the typed events match what the bundled native SDKs know. Bump
# it only to their pin, then `make sync-protos protos` and review the diff.
PROTO_MODULE := buf.build/pugsh/pug
PROTO_COMMIT := 432c927edc274179ad23f1498a6ad20d
# An allowlist: only the event schemas, since the native SDKs own the wire protos. buf adds the
# transitive imports (buf/validate).
PROTO_PATHS := --path common/events/v1

sync-protos:
	rm -rf proto
	buf export $(PROTO_MODULE):$(PROTO_COMMIT) --output proto $(PROTO_PATHS)
	@echo "Synced the event protos into proto/ at $(PROTO_COMMIT). Run 'make protos' to regenerate."

proto-latest:
	@buf registry module commit resolve $(PROTO_MODULE):main

# Proves proto/ is exactly what the pinned commit exports. Needs the network, so it runs at release
# rather than on every CI run.
check-proto-pin:
	@rm -rf build/proto-pin
	@buf export $(PROTO_MODULE):$(PROTO_COMMIT) --output build/proto-pin $(PROTO_PATHS)
	@if diff -r proto build/proto-pin; then \
	  echo "proto/ matches $(PROTO_MODULE):$(PROTO_COMMIT)"; \
	else \
	  echo "proto/ diverges from $(PROTO_COMMIT): re-run 'make sync-protos protos'"; exit 1; \
	fi

GENERATED := src/generated WELL_KNOWN_EVENTS.md

# Everything generated from proto/.
protos: typed-events

# The typed track() surface (src/generated/well-known-events.ts) and its reference (WELL_KNOWN_EVENTS.md).
typed-events:
	@mkdir -p build
	buf build --path proto/common/events/v1 -o build/events.json
	bun scripts/gen-events.ts build/events.json src/generated/well-known-events.ts WELL_KNOWN_EVENTS.md

# The generated files must match a fresh `make protos`. Compares the working tree with git's index, so
# it holds for staged files as well as committed ones; a generated file git does not know is drift too.
check-codegen:
	@git diff --quiet -- $(GENERATED) && test -z "$$(git ls-files --others --exclude-standard -- $(GENERATED))" \
	  || { git status --short -- $(GENERATED); echo "codegen drift: run 'make protos' and commit"; exit 1; }

# React Native's codegen over src/NativePugReactNative.ts, as an app's build runs it: proves the spec
# parses, and writes the Java spec class and the ObjC++ protocol the native glue must match into
# build/codegen (not committed).
codegen:
	rm -rf build/codegen
	node node_modules/react-native/scripts/generate-codegen-artifacts.js -p . -t all -o build/codegen -s library

# The Android glue's value and option decoding and its log relay (android/.../bridge), on a plain JVM:
# needs a JDK (JAVA_HOME), not the Android SDK.
test-jvm:
	cd tools/jvm-tests && ./gradlew --console=plain test

# sdk-ios ships through Swift Package Manager only, so its sources are vendored into this package's pod
# at a release tag: React Native's spm_dependency needs dynamic frameworks, which most apps do not use.
# Bump both values together, run `make vendor-ios`, and review the diff.
IOS_SDK_REPO := https://github.com/pug-sh/sdk-ios.git
IOS_SDK_VERSION := 0.2.0
IOS_SDK_COMMIT := 531b5763cf1098b1771e3dadbadd67b440ec3fa1

vendor-ios:
	rm -rf build/sdk-ios ios/Vendor/Pug
	git clone --quiet --depth 1 --branch $(IOS_SDK_VERSION) $(IOS_SDK_REPO) build/sdk-ios
	@test "$$(git -C build/sdk-ios rev-parse HEAD)" = "$(IOS_SDK_COMMIT)" \
	  || { echo "sdk-ios $(IOS_SDK_VERSION) is not $(IOS_SDK_COMMIT): the tag moved or the pin is wrong"; exit 1; }
	mkdir -p ios/Vendor
	cp -R build/sdk-ios/Sources/Pug ios/Vendor/Pug
	cp build/sdk-ios/LICENSE ios/Vendor/Pug/LICENSE
	@echo "Vendored sdk-ios $(IOS_SDK_VERSION) ($(IOS_SDK_COMMIT)) into ios/Vendor/Pug."

# Proves ios/Vendor/Pug is exactly sdk-ios at the pin. Needs the network, so it runs at release.
check-ios-vendor:
	@rm -rf build/sdk-ios-check
	@git clone --quiet --depth 1 --branch $(IOS_SDK_VERSION) $(IOS_SDK_REPO) build/sdk-ios-check
	@test "$$(git -C build/sdk-ios-check rev-parse HEAD)" = "$(IOS_SDK_COMMIT)" \
	  || { echo "sdk-ios $(IOS_SDK_VERSION) is not $(IOS_SDK_COMMIT): the tag moved or the pin is wrong"; exit 1; }
	@if diff -r -x LICENSE build/sdk-ios-check/Sources/Pug ios/Vendor/Pug; then \
	  echo "ios/Vendor/Pug matches sdk-ios $(IOS_SDK_VERSION) ($(IOS_SDK_COMMIT))"; \
	else \
	  echo "ios/Vendor/Pug diverges from sdk-ios $(IOS_SDK_VERSION): run 'make vendor-ios'"; exit 1; \
	fi

# The iOS glue's value and option decoding and its log relay (ios/PugBridge) against the vendored
# sdk-ios, built for macOS by SwiftPM. With only the command-line tools selected, SwiftPM misses Swift
# Testing's macro plugin, which lives in a subdirectory; under Xcode the flag must not be passed.
SWIFT_TEST_FLAGS := $(if $(findstring CommandLineTools,$(shell xcode-select -p 2>/dev/null)),-Xswiftc -plugin-path -Xswiftc /Library/Developer/CommandLineTools/usr/lib/swift/host/plugins/testing)

test-swift:
	cd tools/swift-tests && swift test $(SWIFT_TEST_FLAGS)

# No em dashes in code, comments or docs. The pattern is built with printf so this file does not
# match itself; vendored, generated and tool-scratch paths are exempt.
DASH_EXCLUDES := --exclude-dir=node_modules --exclude-dir=proto --exclude-dir=Vendor --exclude-dir=generated \
  --exclude-dir=lib --exclude-dir=build --exclude-dir=.git --exclude-dir=.gradle --exclude-dir=.build \
  --exclude-dir=superpowers --exclude-dir=.superpowers --exclude-dir=.remember \
  --exclude=bun.lock --exclude=WELL_KNOWN_EVENTS.md

lint-dashes:
	@if grep -rIn $(DASH_EXCLUDES) "$$(printf '\342\200\224')" .; then \
	  echo "Em dashes are not allowed (see above)"; exit 1; \
	fi

# The npm package carries what an app's build needs and none of the tooling.
check-pack:
	bun scripts/check-pack.ts

# The example app against the built declarations in lib/, under its own TypeScript (Expo's): proves
# the published types work in an app.
typecheck-example:
	cd example && bun --bun tsc --noEmit

# Everything CI's js job checks: generated code, formatting, types, tests, dead code, the build, the
# example app's types, the spec under React Native's codegen, and the package's contents.
ci-js: protos check-codegen lint-dashes
	bun run lint:check
	bun run typecheck
	bun run test
	bun run knip
	bun run build
	$(MAKE) typecheck-example codegen check-pack

# Done, on a Mac with a JDK (JAVA_HOME) and the Swift tools. CI splits it across runners and also
# builds the example app for Android and iOS, which no local target does.
check: ci-js test-jvm test-swift
