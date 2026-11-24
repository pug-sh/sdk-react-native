// Type-level tests: checked by `bun run typecheck`, never run or emitted. Each @ts-expect-error is the
// assertion, and fails as TS2578 once the error it expects stops happening. Bindings are exported
// because noUnusedLocals reports unexported ones.
import { createNavigationContainerRef } from '@react-navigation/native'
import { useTrackingConsent, whenConsentReady } from './pug.js'
import type { InitOptions, NavigationRefLike, TrackArgs, TrackFn, WellKnownEventName } from './types.js'

export declare const track: TrackFn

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
// @ts-expect-error a duration is taken as positionMs, in milliseconds
track('video_play', { videoId: 'v1', position: 1500 })
track('checkout_v2')
track('checkout_v2', { at: new Date(), big: 10n, nested: { a: [1, 'x', null] }, gone: undefined })
// @ts-expect-error a function is not a property value
track('checkout_v2', { f: () => 1 })
// The SDK tracks screen_view itself, so track() takes it as a custom event.
track('screen_view', { screenName: 'Home' })

// A wrapper forwarding its own type parameter must not hit TS2590 (union too complex to represent).
export const forward = <E extends WellKnownEventName | (string & {})>(event: E, ...args: TrackArgs<E>) =>
  track(event, ...args)

export const a: InitOptions = { apiKey: 'pub_x', endpoint: undefined, storage: 'memory' }
// @ts-expect-error apiKey is required
export const b: InitOptions = {}
// @ts-expect-error storage is 'files' or 'memory'
export const c: InitOptions = { apiKey: 'pub_x', storage: 'disk' }

export const ref: NavigationRefLike = createNavigationContainerRef()

export const ready: Promise<void> = whenConsentReady()
export const readyThen: Promise<void> = whenConsentReady(() => {})
// @ts-expect-error consent is undefined until the SDK has read it
export const pending: boolean = useTrackingConsent().pending
export const pendingOnceKnown: boolean | undefined = useTrackingConsent()?.pending
