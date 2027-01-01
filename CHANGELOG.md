# Changelog

## Unreleased

- `$passive` marks an event that can come while the user isn't there, such as a sync in the background:
  `track('sync_done', { $passive: true })`. It begins no session, keeps none going, and doesn't count for
  when the user was last seen. The native SDKs used to drop a property of that name.
- Thirteen well-known events are passive without a mark, among them `notification_received`,
  `payment_failed` and the `app_update` that the SDK tracks. They used to begin a session or keep one
  going, so an app that gets them while nobody uses it has fewer and shorter sessions from now on.
  `$passive: false` makes one of them count.
- If you host the server yourself, update it first. An older one counts a passive event as activity, and
  shows one that comes outside a session as a session of its own.

## 0.3.1

- Nothing changes for apps: this is 0.3.0 with a new version number. The example app's `node-forge` moves
  to 1.5.0 for GHSA-4f24-j528-49r3 and GHSA-8vcw-c7rf-mfwq. This package doesn't depend on `node-forge`:
  an app gets its copy from Expo's CLI, so update it there.

## 0.3.0

- Bundles `sh.pug:android` 0.6.0 and sdk-ios 0.5.0 (commit `47e1c6f7`), with the event schemas at proto
  commit `2f712d9cc49446fa92becfca3039561d`.
- `ad_impression` is a well-known event, for one ad shown and what it earned:
  `track('ad_impression', { amount: 0.0042, currency: 'USD', source: 'admob', format: 'banner' })`.
  `amount` is in whole currency units, so divide AdMob's `valueMicros` by 1,000,000.
- On Android, an event kind over 255 characters is dropped with a warning and `identify` rejects an id
  over 255, the limits the server enforces since v0.0.86. At start, a stored user id over the limit is
  discarded, leaving the user anonymous until `identify` is called again, and stored events over either
  limit are dropped. sdk-ios does not check either limit yet: there the server refuses a longer kind or
  id, and the events of a user whose longer id was stored before the server had the limit.

## 0.2.0

- Bundles `sh.pug:android` 0.5.0 and sdk-ios 0.4.0 (commit `5c0d906a`), with the event schemas at their
  proto commit, `4139774705004e4eaff8ad8cadd7ff2f`. Well-known events gain optional properties, such as
  `productName`, `planName`, `messageType` and `method`, the first for `signup`, `signin` and `share`.
- Every event says which SDK sent it: `$lib` is `sdk-react-native` and `$sdkVersion` this package's
  version, where `$sdkVersion` was the native SDK's and `$lib` was missing (#15). The native SDKs send
  them through their `wrapper` option, after everything the app supplies.
- The README says Expo is optional: the SDK works in bare React Native apps and in Expo apps with a
  development build.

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
