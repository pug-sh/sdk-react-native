import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from 'vitest'
import { loggerOf, toNativeOptions } from './options.js'
import { SDK_VERSION } from './version.js'

let warn: MockInstance<typeof console.warn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

test("sends only the API key, the two React Native defaults and this package's name when nothing else is set", () => {
  expect(toNativeOptions({ apiKey: 'pub_x' }, false)).toEqual({
    apiKey: 'pub_x',
    autoScreenViews: false,
    memoryStorage: false,
    wrapperName: 'sdk-react-native',
    wrapperVersion: SDK_VERSION,
  })
  expect(warn).not.toHaveBeenCalled()
})

test('passes every option through, renaming the two React Native ones', () => {
  expect(
    toNativeOptions(
      {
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
        logger: { debug: () => {}, warn: () => {}, error: () => {} },
      },
      true,
    ),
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
    logger: true,
    wrapperName: 'sdk-react-native',
    wrapperVersion: SDK_VERSION,
  })
})

test('names this package and its version, which the app cannot change', () => {
  expect(
    toNativeOptions({ apiKey: 'pub_x', wrapperName: 'app', wrapperVersion: '9.9.9' } as never, false),
  ).toMatchObject({ wrapperName: 'sdk-react-native', wrapperVersion: SDK_VERSION })
  expect(warn.mock.calls).toEqual([
    ['[Pug] Unknown init() option "wrapperName" was ignored'],
    ['[Pug] Unknown init() option "wrapperVersion" was ignored'],
  ])
})

test("keeps files storage as the native SDK's default", () => {
  expect(toNativeOptions({ apiKey: 'pub_x', storage: 'files' }, false).memoryStorage).toBe(false)
})

test.each<[string, unknown, string]>([
  ['batchMaxSize', '20', 'it must be a finite number'],
  ['batchMaxWaitMs', Number.NaN, 'it must be a finite number'],
  ['debug', 'yes', 'it must be a boolean'],
  ['nativeScreenViews', 1, 'it must be a boolean'],
  ['endpoint', 5, 'it must be a string'],
  ['defaultTrackingConsent', 'maybe', 'it must be "granted" or "denied"'],
  ['storage', 'disk', 'it must be "files" or "memory"'],
  ['logger', { warn: () => {} }, 'it must have debug, warn and error functions'],
  ['logger', () => {}, 'it must have debug, warn and error functions'],
])('drops %s = %s with a warning', (key, value, reason) => {
  expect(toNativeOptions({ apiKey: 'pub_x', [key]: value } as never, false)).toEqual({
    apiKey: 'pub_x',
    autoScreenViews: false,
    memoryStorage: false,
    wrapperName: 'sdk-react-native',
    wrapperVersion: SDK_VERSION,
  })
  expect(warn.mock.calls).toEqual([[`[Pug] init() option "${key}" was ignored: ${reason}`]])
})

test('skips an option set to undefined without a warning', () => {
  expect(toNativeOptions({ apiKey: 'pub_x', batchMaxSize: undefined }, false)).toEqual({
    apiKey: 'pub_x',
    autoScreenViews: false,
    memoryStorage: false,
    wrapperName: 'sdk-react-native',
    wrapperVersion: SDK_VERSION,
  })
  expect(warn).not.toHaveBeenCalled()
})

test('warns about an option it does not know, such as a stale or misspelled one', () => {
  toNativeOptions({ apiKey: 'pub_x', sanitize: true, constructor: 1 } as never, false)
  expect(warn.mock.calls).toEqual([
    ['[Pug] Unknown init() option "sanitize" was ignored'],
    ['[Pug] Unknown init() option "constructor" was ignored'],
  ])
})

test('asks for the native messages only when told to, whatever the logger', () => {
  const logger = { debug: () => {}, warn: () => {}, error: () => {} }
  expect(toNativeOptions({ apiKey: 'pub_x', logger }, false)).toEqual({
    apiKey: 'pub_x',
    autoScreenViews: false,
    memoryStorage: false,
    wrapperName: 'sdk-react-native',
    wrapperVersion: SDK_VERSION,
  })
  expect(toNativeOptions({ apiKey: 'pub_x' }, true).logger).toBe(true)
  expect(warn).not.toHaveBeenCalled()
})

describe('loggerOf', () => {
  const throwing = () => {
    throw new Error('getter down')
  }

  test('takes an object with debug, warn and error functions, a class instance included', () => {
    class Lines {
      debug() {}
      warn() {}
      error() {}
    }
    const logger = new Lines()
    expect(loggerOf({ apiKey: 'pub_x', logger })).toBe(logger)
    expect(loggerOf({ apiKey: 'pub_x', logger: console })).toBe(console)
  })

  test('finds no logger, rather than throwing, where reading one throws', () => {
    const options = Object.defineProperty({ apiKey: 'pub_x' }, 'logger', { get: throwing, enumerable: true })
    const logger = Object.defineProperty({ warn: () => {}, error: () => {} }, 'debug', { get: throwing })
    expect(loggerOf(options)).toBeUndefined()
    expect(loggerOf({ apiKey: 'pub_x', logger } as never)).toBeUndefined()
    expect(loggerOf({ apiKey: 'pub_x', logger: { warn: () => {} } } as never)).toBeUndefined()
  })
})
