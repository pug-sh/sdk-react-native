// bun scripts/check-pack.ts: fails unless the npm package carries what an app's build needs (the
// compiled JS, the codegen spec, both native modules, the vendored sdk-ios and its privacy manifest)
// and none of the tooling. Run after `bun run build`.
import { execFileSync } from 'node:child_process'

const REQUIRED = [
  'lib/index.js',
  'lib/index.d.ts',
  'src/NativePugReactNative.ts',
  'src/generated/well-known-events.ts',
  'android/build.gradle',
  'android/src/main/java/sh/pug/reactnative/PugReactNativeModule.kt',
  'ios/PugReactNative/PugReactNative.mm',
  'ios/PugBridge/PugBridge.swift',
  'ios/Vendor/Pug/Pug.swift',
  'ios/Vendor/Pug/PrivacyInfo.xcprivacy',
  'PugReactNative.podspec',
  'README.md',
  'WELL_KNOWN_EVENTS.md',
  'CHANGELOG.md',
  'LICENSE',
]

const FORBIDDEN = [/^tools\//, /^example\//, /^proto\//, /^scripts\//, /^docs\//, /\.test\.ts$/, /\.test-d\.ts$/]

// --ignore-scripts: `prepare` would rebuild, and its output would land in the JSON on stdout.
const output = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { encoding: 'utf8' })
const [pack] = JSON.parse(output) as { files: { path: string }[] }[]
const files = new Set(pack?.files.map(file => file.path) ?? [])

const missing = REQUIRED.filter(path => !files.has(path))
const forbidden = [...files].filter(path => FORBIDDEN.some(pattern => pattern.test(path)))

for (const path of missing) console.error(`check-pack: missing from the package: ${path}`)
for (const path of forbidden) console.error(`check-pack: should not be in the package: ${path}`)
if (missing.length > 0 || forbidden.length > 0) process.exit(1)
console.log(`check-pack: ${files.size} files, all required ones and no tooling`)
