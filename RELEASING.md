# Releasing

Pushing a tag `vX.Y.Z` runs `.github/workflows/release.yml`. It first runs all of CI on the tagged
commit, the Android and iOS example builds included, since no local check compiles the native glue.
Then its `check` job verifies the tag against
`package.json`'s version, proves `proto/` and `ios/Vendor/Pug` match their pins, runs `make ci-js`,
fails on any uncommitted change, and packs the package. Its `publish` job, which installs nothing,
publishes that tarball to npm through trusted publishing, with provenance. A publish cannot be undone.

## One-time setup

1. Add a trusted publisher: npmjs.com, `@pug-sh/react-native`, Settings, **Trusted publishing**:
   GitHub Actions, organization `pug-sh`, repository `sdk-react-native`, workflow `release.yml`, no
   environment. The CLI equivalent is
   `npm trust github @pug-sh/react-native --repo pug-sh/sdk-react-native --file release.yml --allow-publish`,
   which needs 2FA on the account. A new trusted publisher must make its first publish within 2 days,
   so add it shortly before the first release.
2. If npm will not take a trusted publisher for a package that does not exist yet, a maintainer
   publishes the first version once from a clean checkout of the tag (`bun install --frozen-lockfile`,
   `make ci-js`, `npm publish --access public`), and sets up step 1 after it.

## Each release

1. Run `make check-proto-pin check-ios-vendor`: the release runs them too, and a failure there costs a
   dead tag.
2. Bump `version` in `package.json` and `SDK_VERSION` in `src/version.ts`, which events send as
   `$sdkVersion` and a test holds to `package.json`. Add the version's entry to `CHANGELOG.md`, naming the
   bundled sdk-android and sdk-ios versions when they changed. The README's opening bullets name them too.
3. Run `make check` (with `JAVA_HOME` set) and commit.
4. Tag and push: `git tag vX.Y.Z && git push origin vX.Y.Z`.
5. Watch the workflow, then check the package page on npmjs.com.
