import { afterEach, beforeEach, expect, type MockInstance, test, vi } from 'vitest'
import { type FakeNative, fakeNative } from './native.test-utils.js'
import type { NavigationRefLike } from './types.js'

const holder = vi.hoisted(() => ({ native: null as FakeNative | null }))
vi.mock('./NativePugReactNative.js', () => ({
  get default() {
    return holder.native
  },
}))

let native: FakeNative
let warn: MockInstance<typeof console.warn>
let error: MockInstance<typeof console.error>

beforeEach(() => {
  vi.resetModules()
  native = fakeNative()
  holder.native = native
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  error = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

// A container ref as React Navigation 7's behaves: addListener returns the function that removes it.
const fakeRef = (route: { name: string } | undefined = { name: 'Home' }, ready = true) => {
  const listeners = { ready: new Set<() => void>(), state: new Set<() => void>() }
  const current: { route: { name: string } | undefined; ready: boolean } = { route, ready }
  const ref: NavigationRefLike = {
    isReady: () => current.ready,
    getCurrentRoute: () => current.route,
    addListener: (type, listener) => {
      listeners[type].add(listener)
      return () => {
        listeners[type].delete(listener)
      }
    },
  }
  const emit = (type: 'ready' | 'state') => {
    for (const listener of [...listeners[type]]) listener()
  }
  return { ref, current, listeners, emit }
}

const load = async () => (await import('./navigation.js')).trackNavigation

const screens = (): unknown[] => native.screen.mock.calls.map(call => call[0])

test('reports the current screen when the container is ready', async () => {
  const trackNavigation = await load()
  trackNavigation(fakeRef().ref)
  expect(screens()).toEqual(['Home'])
})

test('waits for ready when the container is not ready yet', async () => {
  const trackNavigation = await load()
  const nav = fakeRef({ name: 'Home' }, false)
  trackNavigation(nav.ref)
  expect(screens()).toEqual([])
  nav.current.ready = true
  nav.emit('ready')
  expect(screens()).toEqual(['Home'])
})

test('reports each state change', async () => {
  const trackNavigation = await load()
  const nav = fakeRef()
  trackNavigation(nav.ref)
  nav.current.route = { name: 'Product' }
  nav.emit('state')
  expect(screens()).toEqual(['Home', 'Product'])
})

test('reports the route again after the app named a screen itself, for native to judge', async () => {
  const trackNavigation = await load()
  const { screen } = await import('./pug.js')
  const nav = fakeRef()
  trackNavigation(nav.ref)
  screen('Promo sheet')
  nav.emit('state')
  expect(screens()).toEqual(['Home', 'Promo sheet', 'Home'])
})

test('skips an undefined route and an empty name', async () => {
  const trackNavigation = await load()
  const nav = fakeRef()
  // Set rather than passed: an undefined argument would take fakeRef's default route.
  nav.current.route = undefined
  trackNavigation(nav.ref)
  nav.current.route = { name: '' }
  nav.emit('state')
  expect(screens()).toEqual([])
})

test('stops after unsubscribing, and unsubscribing twice is harmless', async () => {
  const trackNavigation = await load()
  const nav = fakeRef()
  const stop = trackNavigation(nav.ref)
  stop()
  expect(() => stop()).not.toThrow()
  expect(nav.listeners.ready.size).toBe(0)
  expect(nav.listeners.state.size).toBe(0)
  nav.current.route = { name: 'Product' }
  nav.emit('state')
  expect(screens()).toEqual(['Home'])
})

test('a second subscription keeps working after the first is removed', async () => {
  const trackNavigation = await load()
  const nav = fakeRef()
  const first = trackNavigation(nav.ref)
  trackNavigation(nav.ref)
  first()
  nav.current.route = { name: 'Product' }
  nav.emit('state')
  expect(screens()).toEqual(['Home', 'Home', 'Product'])
})

test('contains a ref that throws', async () => {
  const trackNavigation = await load()
  const nav = fakeRef()
  const boom = new Error('boom')
  nav.ref.getCurrentRoute = () => {
    throw boom
  }
  expect(() => trackNavigation(nav.ref)).not.toThrow()
  expect(() => nav.emit('state')).not.toThrow()
  expect(error.mock.calls).toEqual([
    ['[Pug] Screen tracking failed', boom],
    ['[Pug] Screen tracking failed', boom],
  ])
})

test('warns about something that is not a navigation container ref', async () => {
  const trackNavigation = await load()
  const stop = trackNavigation({} as never)
  expect(typeof stop).toBe('function')
  expect(() => stop()).not.toThrow()
  expect(warn.mock.calls).toEqual([['[Pug] trackNavigation() needs a navigation container ref']])
})
