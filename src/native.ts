import { log } from './log.js'
import NativePugReactNative, { type Spec } from './NativePugReactNative.js'

let reported = false

/** The Turbo Module, or null when the app was built without it, which is reported once. */
export const nativeModule = (): Spec | null => {
  if (NativePugReactNative != null) return NativePugReactNative
  if (!reported) {
    reported = true
    log.error(
      'The native module PugReactNative is not available, so @pug-sh/react-native does nothing here. On Android ' +
        'and iOS, rebuild the app after installing it (Expo Go cannot load it; use a development build). On the ' +
        'web, use @pug-sh/browser.',
    )
  }
  return null
}
