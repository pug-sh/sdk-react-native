import { afterEach, beforeEach, expect, type MockInstance, test, vi } from 'vitest'
import { toNativeOptions } from './options.js'

let warn: MockInstance<typeof console.warn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

test('sends only the API key and the two React Native defaults when nothing else is set', () => {
  expect(toNativeOptions({ apiKey: 'pub_x' })).toEqual({
    apiKey: 'pub_x',
    autoScreenViews: false,
    memoryStorage: false,
  })
  expect(warn).not.toHaveBeenCalled()
})

test('passes every option through, renaming the two React Native ones', () => {
  expect(
    toNativeOptions({
      apiKey: 'pub_x',
      endpoint: 'https://e.example',
      debug: true,
      dryRun: true,
      batchMaxSize: 20,
      batchMaxWaitMs: 10000,
      batchMaxQueueSize: 500,
      sessionIdleTimeoutMs: 60000,
      sessionMaxDurationMs: 3600000,
      defaultTrackingConsent: 'denied',
      persistTrackingConsent: false,
      autoOpenCloseEvents: false,
      autoInstallEvents: false,
      nativeScreenViews: true,
      storage: 'memory',
    }),
  ).toEqual({
    apiKey: 'pub_x',
    endpoint: 'https://e.example',
    debug: true,
    dryRun: true,
    batchMaxSize: 20,
    batchMaxWaitMs: 10000,
    batchMaxQueueSize: 500,
    sessionIdleTimeoutMs: 60000,
    sessionMaxDurationMs: 3600000,
    defaultTrackingConsent: 'denied',
    persistTrackingConsent: false,
    autoOpenCloseEvents: false,
    autoInstallEvents: false,
    autoScreenViews: true,
    memoryStorage: true,
  })
})

test("keeps files storage as the native SDK's default", () => {
  expect(toNativeOptions({ apiKey: 'pub_x', storage: 'files' }).memoryStorage).toBe(false)
})

test.each<[string, unknown, string]>([
  ['batchMaxSize', '20', 'it must be a finite number'],
  ['batchMaxWaitMs', Number.NaN, 'it must be a finite number'],
  ['debug', 'yes', 'it must be a boolean'],
  ['nativeScreenViews', 1, 'it must be a boolean'],
  ['endpoint', 5, 'it must be a string'],
  ['defaultTrackingConsent', 'maybe', 'it must be "granted" or "denied"'],
  ['storage', 'disk', 'it must be "files" or "memory"'],
])('drops %s = %s with a warning', (key, value, reason) => {
  expect(toNativeOptions({ apiKey: 'pub_x', [key]: value } as never)).toEqual({
    apiKey: 'pub_x',
    autoScreenViews: false,
    memoryStorage: false,
  })
  expect(warn.mock.calls).toEqual([[`[Pug] init() option "${key}" was ignored: ${reason}`]])
})

test('skips an option set to undefined without a warning', () => {
  expect(toNativeOptions({ apiKey: 'pub_x', batchMaxSize: undefined })).toEqual({
    apiKey: 'pub_x',
    autoScreenViews: false,
    memoryStorage: false,
  })
  expect(warn).not.toHaveBeenCalled()
})

test('warns about an option it does not know, such as a stale or misspelled one', () => {
  toNativeOptions({ apiKey: 'pub_x', sanitize: true, constructor: 1 } as never)
  expect(warn.mock.calls).toEqual([
    ['[Pug] Unknown init() option "sanitize" was ignored'],
    ['[Pug] Unknown init() option "constructor" was ignored'],
  ])
})
