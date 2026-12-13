// Here rather than in src/, which is typed for React Native, not node:fs.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import { SDK_VERSION } from '../src/version.js'

test("SDK_VERSION, which every event carries as $sdkVersion, is package.json's version", () => {
  const manifest = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8')
  expect(SDK_VERSION).toBe(JSON.parse(manifest).version)
})
