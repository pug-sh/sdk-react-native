# Changelog

## Unreleased

- Bundles `sh.pug:android` 0.4.0 and sdk-ios 0.3.0 (commit `19691bb7`), with the event schemas at their
  proto commit, `4139774705004e4eaff8ad8cadd7ff2f`. Well-known events gain optional properties, such as
  `productName`, `planName`, `messageType` and `method`, the first for `signup`, `signin` and `share`.
- Every event says which SDK sent it: `$lib` is `sdk-react-native` and `$sdkVersion` this package's
  version, where `$sdkVersion` was the native SDK's and `$lib` was missing (#15). The native SDKs send
  them through their `wrapper` option, after everything the app supplies.

## 0.1.1

- The README says Expo is optional: the SDK works in bare React Native apps and in Expo apps with a
  development build. The bundled native SDKs are unchanged: `sh.pug:android` 0.3.0 and sdk-ios 0.2.0.

## 0.1.0

The first release.

- Pug for React Native 0.83 or newer on the New Architecture, in bare apps and Expo development builds,
  over Pug's native SDKs: `sh.pug:android` 0.3.0 and sdk-ios 0.2.0 (commit `531b5763`), vendored into
  the pod.
- `init`, `track` with typed well-known events, `identify`, `screen`, `reset`, `rotateSession`, `flush`,
  `destroy`, and tracking consent: `optInTracking`, `optOutTracking`, `getTrackingConsent`,
  `isTrackingEnabled`, `isConsentPending`, `whenConsentReady` (a promise), and `useTrackingConsent` for
  components.
- `trackNavigation` for React Navigation 7 and Expo Router.
- `logger`, an `init()` option that receives the SDK's messages instead of the console, Logcat and the
  system log, the native SDKs' included. `console` is one.
- Durations go out as durations, which the server stores as seconds: a well-known event's `<name>Ms`,
  and any property that is a `Duration`, an object of only `seconds` and `nanos` as `@pug-sh/browser`
  takes it. A well-known event also takes its duration as a `Duration` under the property's own name. On
  iOS 15, which has no Swift `Duration`, a duration is sent as its number of seconds.
- The typed events come from Pug's event schemas at proto commit `432c927edc274179ad23f1498a6ad20d`,
  the pin of both native SDKs.
- A self-hosted server and events worker must be at v0.0.65 or later: an older server drops the events
  that carry a duration (before v0.0.55, their whole batch), and an older events worker loses their whole
  batch. The server should be at v0.0.66 or later for iOS's device names: an older one stores the
  model's identifier, such as `iPhone17,1`, in `$device` too.
