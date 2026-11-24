// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from 'vitest'
import { type FakeNative, fakeNative } from './native.test-utils.js'
import type { TrackingConsentState } from './types.js'

// As in pug.test.ts: each test loads the API afresh against the native module it puts here.
const holder = vi.hoisted(() => ({ native: null as FakeNative | null }))
vi.mock('./NativePugReactNative.js', () => ({
  get default() {
    return holder.native
  },
}))

// Tells React that these tests wrap their updates in act().
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let error: MockInstance<typeof console.error>

beforeEach(() => {
  vi.resetModules()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  error = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

// A native SDK that reads the stored consent when the test says so, answering 'denied', not chosen yet.
const nativeReadingConsent = () => {
  const native = fakeNative()
  native.getTrackingConsent.mockReturnValue('denied')
  native.isConsentPending.mockReturnValue(true)
  const reads: (() => void)[] = []
  native.whenConsentReady.mockImplementation(
    () =>
      new Promise<void>(resolve => {
        reads.push(resolve)
      }),
  )
  // Finishes the read that the nth whenConsentReady() call waits for.
  const read = (nth = 0) =>
    act(async () => {
      reads[nth]?.()
    })
  return { native, read }
}

const load = async (native: FakeNative | null) => {
  holder.native = native
  return import('./pug.js')
}

// The happy-dom environment's document: src/ is typed for React Native, which has no DOM.
const { document } = globalThis as unknown as { document: { createElement: (tag: 'div') => Element } }

// Renders a component that uses the hook, recording what each render saw.
const render = async (pug: Awaited<ReturnType<typeof load>>) => {
  const seen: (TrackingConsentState | undefined)[] = []
  const Consent = () => {
    seen.push(pug.useTrackingConsent())
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => {
    root.render(createElement(Consent))
  })
  return {
    seen,
    latest: () => seen.at(-1),
    unmount: () =>
      act(async () => {
        root.unmount()
      }),
  }
}

describe('useTrackingConsent', () => {
  test('is undefined until the native SDK has read the stored choice, and asks no getter before', async () => {
    const { native, read } = nativeReadingConsent()
    const pug = await load(native)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    expect(view.latest()).toBeUndefined()
    expect(native.getTrackingConsent).not.toHaveBeenCalled()
    expect(native.isConsentPending).not.toHaveBeenCalled()
    await read()
    expect(view.latest()).toEqual({ consent: 'denied', pending: true })
    expect(error).not.toHaveBeenCalled()
  })

  test('renders again with what the getters answer after optInTracking() and optOutTracking()', async () => {
    const { native, read } = nativeReadingConsent()
    const pug = await load(native)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    await read()
    native.getTrackingConsent.mockReturnValue('granted')
    native.isConsentPending.mockReturnValue(false)
    await act(async () => pug.optInTracking())
    expect(view.latest()).toEqual({ consent: 'granted', pending: false })
    native.getTrackingConsent.mockReturnValue('denied')
    await act(async () => pug.optOutTracking())
    expect(view.latest()).toEqual({ consent: 'denied', pending: false })
  })

  test('renders again when only pending changes, as when the user declines under a denied default', async () => {
    const { native, read } = nativeReadingConsent()
    const pug = await load(native)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    await read()
    native.isConsentPending.mockReturnValue(false)
    await act(async () => pug.optOutTracking())
    expect(view.latest()).toEqual({ consent: 'denied', pending: false })
  })

  test('knows a choice made before the stored one was read', async () => {
    const { native } = nativeReadingConsent()
    native.getTrackingConsent.mockReturnValue('granted')
    native.isConsentPending.mockReturnValue(false)
    const pug = await load(native)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    await act(async () => pug.optInTracking())
    expect(view.latest()).toEqual({ consent: 'granted', pending: false })
  })

  test('does not render again while the getters answer the same', async () => {
    const { native, read } = nativeReadingConsent()
    const pug = await load(native)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    await read()
    const renders = view.seen.length
    await act(async () => pug.optOutTracking())
    expect(view.seen.length).toBe(renders)
  })

  test('is undefined again after destroy(), until the next init() has read the choice', async () => {
    const { native, read } = nativeReadingConsent()
    const pug = await load(native)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    await act(async () => pug.destroy())
    pug.init('proj', { apiKey: 'pub_x' })
    // The read the first init() waited for says nothing about the second one's.
    await read(0)
    expect(view.latest()).toBeUndefined()
    await read(1)
    expect(view.latest()).toEqual({ consent: 'denied', pending: true })
  })

  test('is undefined again as soon as destroy() is called, once the choice was read', async () => {
    const { native, read } = nativeReadingConsent()
    const pug = await load(native)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    await read()
    await act(async () => pug.destroy())
    expect(view.latest()).toBeUndefined()
  })

  test('stops rendering once the component unmounts', async () => {
    const { native, read } = nativeReadingConsent()
    const pug = await load(native)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    await read()
    await view.unmount()
    const renders = view.seen.length
    native.getTrackingConsent.mockReturnValue('granted')
    await act(async () => pug.optInTracking())
    expect(view.seen.length).toBe(renders)
    expect(error).not.toHaveBeenCalled()
  })

  test('stays undefined without the native module', async () => {
    const pug = await load(null)
    pug.init('proj', { apiKey: 'pub_x' })
    const view = await render(pug)
    await act(async () => pug.optInTracking())
    expect(view.latest()).toBeUndefined()
  })
})
