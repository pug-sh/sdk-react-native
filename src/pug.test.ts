import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from 'vitest'
import { type FakeNative, fakeNative } from './native.test-utils.js'

// The spec module is the one place that reaches React Native; each test loads the API afresh against
// whatever native module (or none) it puts here. A getter, because vi.resetModules() keeps a mocked
// module's exports: a plain value would pin the first test's module for every test.
const holder = vi.hoisted(() => ({ native: null as FakeNative | null }))
vi.mock('./NativePugReactNative.js', () => ({
  get default() {
    return holder.native
  },
}))

let warn: MockInstance<typeof console.warn>
let error: MockInstance<typeof console.error>

beforeEach(() => {
  vi.resetModules()
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  error = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

const load = async (native: FakeNative | null = fakeNative()) => {
  holder.native = native
  return { pug: await import('./pug.js'), native }
}

const settle = () => new Promise<void>(resolve => setTimeout(() => resolve(), 0))

const warnings = (): string[] => warn.mock.calls.map(call => String(call[0]))

describe('init', () => {
  test('configures the native SDK with the options it understands', async () => {
    const { pug, native } = await load()
    pug.init('proj', { apiKey: 'pub_x' })
    expect(native?.configure.mock.calls).toEqual([
      ['proj', { apiKey: 'pub_x', autoScreenViews: false, memoryStorage: false }],
    ])
  })

  test('forwards a second call, which the native SDK ignores with a warning (Fast Refresh, reloads)', async () => {
    const { pug, native } = await load()
    pug.init('proj', { apiKey: 'pub_x' })
    expect(() => pug.init('proj', { apiKey: 'pub_x' })).not.toThrow()
    expect(native?.configure).toHaveBeenCalledTimes(2)
  })

  test.each<[unknown]>([[''], ['  '], [42], [undefined]])('throws for the projectId %j', async projectId => {
    const { pug, native } = await load()
    expect(() => pug.init(projectId as never, { apiKey: 'pub_x' })).toThrow('Pug: init() needs a projectId')
    expect(native?.configure).not.toHaveBeenCalled()
  })

  test.each<[unknown]>([[undefined], [null], ['pub_x'], [{}], [{ apiKey: '' }], [{ apiKey: ' ' }], [{ apiKey: 7 }]])(
    'throws for the options %j',
    async options => {
      const { pug, native } = await load()
      expect(() => pug.init('proj', options as never)).toThrow('Pug: init() needs options with an apiKey')
      expect(native?.configure).not.toHaveBeenCalled()
    },
  )

  test("throws the native SDK's configuration error as it is", async () => {
    const native = fakeNative()
    native.configure.mockReturnValue('Pug.init() needs a public API key (pub_…), not a private key or the project id')
    const { pug } = await load(native)
    expect(() => pug.init('proj', { apiKey: 'prv_x' })).toThrow(
      new Error('Pug.init() needs a public API key (pub_…), not a private key or the project id'),
    )
  })

  test('logs, and does not throw, when the bridge itself fails', async () => {
    const native = fakeNative()
    const boom = new Error('boom')
    native.configure.mockImplementation(() => {
      throw boom
    })
    const { pug } = await load(native)
    expect(() => pug.init('proj', { apiKey: 'pub_x' })).not.toThrow()
    expect(error.mock.calls).toEqual([['[Pug] init() failed', boom]])
  })
})

describe('track', () => {
  test('sends the encoded properties', async () => {
    const { pug, native } = await load()
    pug.track('purchase', { productId: 'sku-1', amount: 89 })
    expect(native?.track.mock.calls).toEqual([
      ['purchase', { productId: ['s', 'sku-1'], amount: ['i', 89] }, false, null],
    ])
  })

  test('sends no properties and no options as null and false', async () => {
    const { pug, native } = await load()
    pug.track('k')
    expect(native?.track.mock.calls).toEqual([['k', null, false, null]])
  })

  test('passes immediate and the timestamp', async () => {
    const { pug, native } = await load()
    pug.track('k', {}, { immediate: true, timestamp: 1700000000000 })
    expect(native?.track.mock.calls).toEqual([['k', {}, true, 1700000000000]])
  })

  test('ignores a timestamp that is not a finite number', async () => {
    const { pug, native } = await load()
    pug.track('k', undefined, { timestamp: Number.NaN })
    expect(native?.track.mock.calls).toEqual([['k', null, false, null]])
    expect(warnings()).toEqual([expect.stringContaining('"timestamp" was ignored')])
  })

  test('drops an event whose kind is not a string', async () => {
    const { pug, native } = await load()
    pug.track(42 as unknown as string)
    expect(native?.track).not.toHaveBeenCalled()
    expect(warnings()).toEqual([expect.stringContaining('the event kind must be a string')])
  })

  test('sends no properties when they are not an object', async () => {
    const { pug, native } = await load()
    pug.track('k', 'oops' as never)
    expect(native?.track.mock.calls).toEqual([['k', null, false, null]])
    expect(warnings()).toEqual([expect.stringContaining('properties were ignored')])
  })
})

describe('identify', () => {
  test('sends the external id and the traits as JSON values', async () => {
    const { pug, native } = await load()
    pug.identify('user-42', { plan: 'pro', since: new Date(0) })
    pug.identify('user-42')
    expect(native?.identify.mock.calls).toEqual([
      ['user-42', { plan: 'pro', since: '1970-01-01T00:00:00.000Z' }],
      ['user-42', null],
    ])
  })

  test('drops an external id that is not a string', async () => {
    const { pug, native } = await load()
    pug.identify(7 as never)
    expect(native?.identify).not.toHaveBeenCalled()
    expect(warnings()).toEqual([expect.stringContaining('the external id must be a string')])
  })

  test('sends no traits when they are not an object', async () => {
    const { pug, native } = await load()
    pug.identify('u', 'plan' as never)
    expect(native?.identify.mock.calls).toEqual([['u', null]])
    expect(warnings()).toEqual([expect.stringContaining('traits were ignored')])
  })
})

test('screen sends a string name and drops anything else', async () => {
  const { pug, native } = await load()
  pug.screen('Home')
  pug.screen({} as never)
  expect(native?.screen.mock.calls).toEqual([['Home']])
  expect(warnings()).toEqual([expect.stringContaining('the screen name must be a string')])
})

test.each(['reset', 'rotateSession', 'flush', 'destroy', 'optInTracking', 'optOutTracking'] as const)(
  '%s calls its native method once',
  async name => {
    const { pug, native } = await load()
    pug[name]()
    expect(native?.[name]).toHaveBeenCalledTimes(1)
  },
)

describe('consent getters', () => {
  test.each<[string | null, string | null]>([
    ['granted', 'granted'],
    ['denied', 'denied'],
    [null, null],
    ['cookieless', null],
  ])('getTrackingConsent reads native %j as %j', async (answer, expected) => {
    const native = fakeNative()
    native.getTrackingConsent.mockReturnValue(answer)
    const { pug } = await load(native)
    expect(pug.getTrackingConsent()).toBe(expected)
  })

  test('isTrackingEnabled and isConsentPending answer what native answers', async () => {
    const native = fakeNative()
    native.isTrackingEnabled.mockReturnValue(false)
    native.isConsentPending.mockReturnValue(true)
    const { pug } = await load(native)
    expect(pug.isTrackingEnabled()).toBe(false)
    expect(pug.isConsentPending()).toBe(true)
  })
})

describe('whenConsentReady', () => {
  test('resolves, and runs the callback, once the native SDK is ready', async () => {
    const native = fakeNative()
    let ready = () => {}
    native.whenConsentReady.mockReturnValue(
      new Promise<void>(resolve => {
        ready = resolve
      }),
    )
    const { pug } = await load(native)
    const callback = vi.fn()
    const resolved = vi.fn()
    pug.whenConsentReady(callback).then(resolved)
    await settle()
    expect(callback).not.toHaveBeenCalled()
    expect(resolved).not.toHaveBeenCalled()
    ready()
    await settle()
    expect(callback).toHaveBeenCalledTimes(1)
    expect(resolved).toHaveBeenCalledTimes(1)
  })

  test('resolves without a callback', async () => {
    const { pug } = await load()
    await expect(pug.whenConsentReady()).resolves.toBeUndefined()
  })

  test('contains a callback that throws, and still resolves', async () => {
    const { pug } = await load()
    const boom = new Error('boom')
    await expect(
      pug.whenConsentReady(() => {
        throw boom
      }),
    ).resolves.toBeUndefined()
    expect(error.mock.calls).toEqual([['[Pug] whenConsentReady() callback failed', boom]])
  })

  test('logs a native failure and still resolves, with consent unknown', async () => {
    const native = fakeNative()
    const boom = new Error('native')
    native.whenConsentReady.mockReturnValue(Promise.reject(boom))
    const { pug } = await load(native)
    const callback = vi.fn()
    await expect(pug.whenConsentReady(callback)).resolves.toBeUndefined()
    expect(callback).toHaveBeenCalledTimes(1)
    expect(error.mock.calls).toEqual([['[Pug] whenConsentReady() failed', boom]])
  })

  test('resolves at once without the native module', async () => {
    const { pug } = await load(null)
    const callback = vi.fn()
    await expect(pug.whenConsentReady(callback)).resolves.toBeUndefined()
    expect(callback).toHaveBeenCalledTimes(1)
  })

  test('ignores a callback that is not a function, and still waits for the native SDK', async () => {
    const { pug, native } = await load()
    await expect(pug.whenConsentReady('later' as never)).resolves.toBeUndefined()
    expect(native?.whenConsentReady).toHaveBeenCalledTimes(1)
    expect(warnings()).toEqual([expect.stringMatching(/whenConsentReady\(\) callback.*must be a function/)])
  })
})

test('never throws when every native method throws, and the getters answer "not known"', async () => {
  const native = fakeNative()
  for (const method of Object.values(native)) {
    method.mockImplementation(() => {
      throw new Error('boom')
    })
  }
  const { pug } = await load(native)
  expect(() => {
    pug.init('proj', { apiKey: 'pub_x' })
    pug.track('k', { a: 1 })
    pug.identify('u', { plan: 'pro' })
    pug.screen('Home')
    pug.reset()
    pug.rotateSession()
    pug.flush()
    pug.destroy()
    pug.optInTracking()
    pug.optOutTracking()
    pug.whenConsentReady(() => {})
  }).not.toThrow()
  expect(pug.getTrackingConsent()).toBeNull()
  expect(pug.isTrackingEnabled()).toBe(false)
  expect(pug.isConsentPending()).toBe(true)
})

test('without the native module, every call is a no-op and one error says how to fix it', async () => {
  const { pug } = await load(null)
  expect(() => {
    pug.init('proj', { apiKey: 'pub_x' })
    pug.track('k', { a: 1 })
    pug.identify('u')
    pug.screen('Home')
    pug.reset()
    pug.rotateSession()
    pug.flush()
    pug.destroy()
    pug.optInTracking()
    pug.optOutTracking()
  }).not.toThrow()
  expect(pug.getTrackingConsent()).toBeNull()
  expect(pug.isTrackingEnabled()).toBe(false)
  expect(pug.isConsentPending()).toBe(true)
  await settle()
  expect(error).toHaveBeenCalledTimes(1)
  expect(String(error.mock.calls[0]?.[0])).toMatch(/PugReactNative.*Expo Go/)
})
