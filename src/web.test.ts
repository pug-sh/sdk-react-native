import { afterEach, beforeEach, expect, type MockInstance, test, vi } from 'vitest'

// react-native-web exports no TurboModuleRegistry: babel-plugin-react-native-web turns the named import into
// undefined. Unlike the other suites, this one loads the real spec module.
vi.mock('react-native', () => ({ Platform: { OS: 'web' }, TurboModuleRegistry: undefined }))

let error: MockInstance<typeof console.error>

beforeEach(() => {
  vi.resetModules()
  error = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

test('on the web the package loads, does nothing, and says once where to look instead', async () => {
  const pug = await import('./index.js')
  expect(() => {
    pug.init('proj', { apiKey: 'pub_x' })
    pug.track('k', { a: 1 })
    pug.identify('u')
    pug.screen('Home')
    pug.reset()
    pug.flush()
    pug.optInTracking()
    pug.trackNavigation({ isReady: () => true, getCurrentRoute: () => ({ name: 'Home' }), addListener: () => () => {} })
  }).not.toThrow()
  expect(pug.getTrackingConsent()).toBeNull()
  expect(pug.isTrackingEnabled()).toBe(false)
  expect(pug.isConsentPending()).toBe(true)
  // An app awaiting it, as on native, must not hang here.
  await expect(pug.whenConsentReady()).resolves.toBeUndefined()
  expect(error).toHaveBeenCalledTimes(1)
  expect(String(error.mock.calls[0]?.[0])).toContain('@pug-sh/browser')
})
