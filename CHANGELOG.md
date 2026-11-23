# Changelog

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
