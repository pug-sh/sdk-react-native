// README.md's code is not compiled, so this keeps its imports honest: every function a snippet imports
// from the package exists. Here rather than in src/, which is typed for React Native, not node:fs.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, vi } from 'vitest'

// The barrel would otherwise load the real react-native, which Node cannot parse.
vi.mock('../src/NativePugReactNative.js', () => ({ default: null }))

const importedNames = (markdown: string): Set<string> => {
  const names = new Set<string>()
  for (const block of markdown.matchAll(/```tsx?\n([\s\S]*?)```/g)) {
    for (const statement of (block[1] ?? '').matchAll(/import\s*\{([^}]*)\}\s*from\s*'@pug-sh\/react-native'/g)) {
      for (const name of (statement[1] ?? '').split(',')) {
        const bare = name.replace(/^\s*type\s+/, '').trim()
        if (bare !== '') names.add(bare)
      }
    }
  }
  return names
}

test('every function the README imports from the package exists', async () => {
  // A path, not a URL: React Native's global URL type, pulled in through src/, is not Node's.
  const readme = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'README.md'), 'utf8')
  const api: Record<string, unknown> = await import('../src/index.js')
  const functions = [...importedNames(readme)].filter(name => /^[a-z]/.test(name))
  for (const name of functions)
    expect(typeof api[name], `${name} is not a function the package exports`).toBe('function')
  expect(functions).toEqual(
    expect.arrayContaining([
      'init',
      'track',
      'identify',
      'screen',
      'trackNavigation',
      'useTrackingConsent',
      'whenConsentReady',
    ]),
  )
})
