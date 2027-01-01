// Type-level tests: checked by `bun run typecheck`, never run or emitted. Each @ts-expect-error is the
// assertion, and fails as TS2578 once the error it expects stops happening. Bindings are exported
// because noUnusedLocals reports unexported ones.
import { createNavigationContainerRef } from '@react-navigation/native'
import { useTrackingConsent, whenConsentReady } from './pug.js'
import type { InitOptions, NavigationRefLike, PropValue, TrackArgs, TrackFn, WellKnownEventName } from './types.js'

export declare const track: TrackFn
export declare const someObject: object
export declare const someRecord: Record<string, unknown>
export class Elapsed {
  seconds = 90
  toJSON() {
    return 'PT1M30S'
  }
}

track('add_to_cart', { productId: 'sku-1', price: 9.99, coupon: 'SPRING' })
track('add_to_cart', { productId: 'sku-1', price: undefined })
// @ts-expect-error productId must be a string
track('add_to_cart', { productId: 1 })
// @ts-expect-error productId is required
track('add_to_cart', { price: 9.99 })
// @ts-expect-error productId is required, so the properties are
track('add_to_cart')
// @ts-expect-error productId is required, so the properties are
track('add_to_cart', undefined, { immediate: true })
track('api_key_created')
track('app_backgrounded', undefined, { immediate: true })
track('video_play', { videoId: 'v1', positionMs: 1500 })
track('video_play', { videoId: 'v1', position: { seconds: 1n, nanos: 500_000_000 } })
// @ts-expect-error a duration under its own name is a Duration, not a number
track('video_play', { videoId: 'v1', position: 1500 })
track('checkout_v2')
track('checkout_v2', { at: new Date(), big: 10n, nested: { a: [1, 'x', null] }, gone: undefined })
track('checkout_v2', { waited: { seconds: 1.5 }, exact: { seconds: 2n, nanos: 1 } })
track('video_play', { videoId: 'v1', position: { nanos: 5 } })
track('video_play', { videoId: 'v1', position: { $typeName: 'google.protobuf.Duration', seconds: 1n, nanos: 0 } })
// @ts-expect-error a Duration sets seconds or nanos
track('video_play', { videoId: 'v1', position: {} })
// @ts-expect-error a protobuf-es Timestamp is not a Duration
track('video_play', { videoId: 'v1', position: { $typeName: 'google.protobuf.Timestamp', seconds: 1n, nanos: 0 } })
// @ts-expect-error a duration with toJSON, as Temporal's and Luxon's have, is sent as JSON text
track('video_play', { videoId: 'v1', position: new Elapsed() })
// @ts-expect-error any object is not a property value
track('checkout_v2', { o: someObject })
// @ts-expect-error nor is a record of unknown values
track('checkout_v2', { r: someRecord })
// @ts-expect-error a function is not a property value
track('checkout_v2', { f: () => 1 })
// Whether an event is passive is true or false, on every event, typed or not.
track('sync_done', { $passive: true })
track('sync_done', { $passive: undefined, items: 3 })
track('payment_failed', { $passive: false, amount: 49 })
// @ts-expect-error $passive is a boolean on a custom event
track('sync_done', { $passive: 'yes' })
// @ts-expect-error and on a well-known one
track('payment_failed', { $passive: 1 })
// The SDK tracks screen_view itself, so track() takes it as a custom event.
track('screen_view', { screenName: 'Home' })

// A wrapper forwarding its own type parameter must not hit TS2590 (union too complex to represent).
export const forward = <E extends WellKnownEventName | (string & {})>(event: E, ...args: TrackArgs<E>) =>
  track(event, ...args)
forward('sync_done', { $passive: true })
// @ts-expect-error $passive is a boolean through a wrapper too
forward('sync_done', { $passive: 'yes' })
// Properties put together elsewhere need no mark.
export declare const ownProperties: Record<string, PropValue>
track('sync_done', ownProperties)

export const a: InitOptions = { apiKey: 'pub_x', endpoint: undefined, storage: 'memory' }
// @ts-expect-error apiKey is required
export const b: InitOptions = {}
// @ts-expect-error storage is 'files' or 'memory'
export const c: InitOptions = { apiKey: 'pub_x', storage: 'disk' }
export const d: InitOptions = { apiKey: 'pub_x', logger: console }
// @ts-expect-error a logger has debug, warn and error
export const e: InitOptions = { apiKey: 'pub_x', logger: { warn: () => {} } }
export class ClassLogger {
  debug(_message: string) {}
  warn(_message: string, _error?: unknown) {}
  error(_message: string, _error?: unknown) {}
}
export const f: InitOptions = { apiKey: 'pub_x', logger: new ClassLogger() }
export const g: InitOptions = {
  apiKey: 'pub_x',
  // @ts-expect-error a native error arrives as its description, not as an Error
  logger: { debug: () => {}, warn: (_message: string, _error?: Error) => {}, error: () => {} },
}

export const ref: NavigationRefLike = createNavigationContainerRef()

export const ready: Promise<void> = whenConsentReady()
export const readyThen: Promise<void> = whenConsentReady(() => {})
// @ts-expect-error consent is undefined until the SDK has read it
export const pending: boolean = useTrackingConsent().pending
export const pendingOnceKnown: boolean | undefined = useTrackingConsent()?.pending
