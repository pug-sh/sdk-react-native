# Changelog

## Unreleased

- On iOS, a null nested in `identify()`'s traits, or a non-finite number there, which becomes null as in
  JSON, is sent as null, as on Android; until now it was left out.
- Bundles `sh.pug:android` 0.3.0 and sdk-ios 0.2.0 (commit `531b5763`), with the event schemas at their
  proto commit, `432c927edc274179ad23f1498a6ad20d`.
- Durations go out as durations, which the server stores as seconds: a well-known event's `<name>Ms`,
  until now text such as `"1.5s"`, and any property that is a `Duration`, an object of only `seconds` and
  `nanos` as `@pug-sh/browser` takes it, until now JSON text such as `{"seconds":31.5}`. A well-known
  event also takes its duration as a `Duration` under the property's own name. Filters and charts on the
  old text do not match the new events. On iOS 15, which has no Swift `Duration`, a duration is sent as
  its number of seconds.
- A self-hosted server and events worker must be at v0.0.65 or later first: an older server drops the
  events that carry a duration (before v0.0.55, their whole batch), and an older events worker loses
  their whole batch. The server should be at v0.0.66 or later first for iOS's device names: an older one
  stores the identifier in `$device` too, and upgrading it later does not rename those events.
- `logger`, an `init()` option that receives the SDK's messages instead of the console, Logcat and the
  system log, the native SDKs' included. `console` is one.
- From the native SDKs: an id starting with `crawler-` is refused like one starting with `cookieless-`,
  and a stored one is discarded, so that user is anonymous until the next `identify`; an event of the
  kind `crawler_request` is dropped; a warning names the events the server dropped from a batch it
  accepted, with its reasons; on iOS, `$device` and `$deviceModel` carry the model's identifier, such as
  `iPhone17,1`, instead of its name. The server names it in `$device` and keeps the identifier in
  `$deviceModel`, so filters on a name in `$deviceModel`, or on the old names of nine iPad Pros in
  `$device`, do not match the new events.

## 0.1.0

The first release.

- Pug for React Native 0.83 or newer on the New Architecture, in bare apps and Expo development builds,
  over Pug's native SDKs: `sh.pug:android` 0.2.1 and sdk-ios 0.1.1 (commit `95a08e44`), vendored into
  the pod.
- `init`, `track` with typed well-known events, `identify`, `screen`, `reset`, `rotateSession`, `flush`,
  `destroy`, and tracking consent: `optInTracking`, `optOutTracking`, `getTrackingConsent`,
  `isTrackingEnabled`, `isConsentPending`, `whenConsentReady` (a promise), and `useTrackingConsent` for
  components.
- `trackNavigation` for React Navigation 7 and Expo Router.
- The typed events come from Pug's event schemas at proto commit `8b5d0680b10c4693b4d9d15d3dbfc663`,
  the pin of both native SDKs.
