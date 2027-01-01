# Pug React Native SDK

Open-source product analytics SDK for React Native, from [Pug](https://pug.sh): event tracking,
identity, sessions, consent, and batched delivery that survives restarts and bad networks, on Pug's
native Android and iOS SDKs.

- React Native 0.83 or newer, on the New Architecture. Expo is optional: it works in bare React
  Native apps, and in Expo apps with a development build (not Expo Go, which cannot load native code).
- Bundles [sdk-android](https://github.com/pug-sh/sdk-android) 0.6.0 and
  [sdk-ios](https://github.com/pug-sh/sdk-ios) 0.5.0, so what happens on the device is theirs: the
  queue and retries, storage, sessions, consent, app lifecycle, install detection and
  auto-properties. This package adds the JavaScript API, typed events and screen tracking for React
  Navigation and Expo Router.
- Android and iOS only. Where the native module is missing, as in Expo Go, on the web or in an app
  not rebuilt since installing, every call does nothing and one error says so. On the web, use
  [`@pug-sh/browser`](https://www.npmjs.com/package/@pug-sh/browser).

## Install

```bash
npm install @pug-sh/react-native   # or: bun add / yarn add / pnpm add @pug-sh/react-native
```

The package has native code, so rebuild the app: `cd ios && pod install` and a new build for a bare
app; `npx expo prebuild`, `npx expo run:android` / `npx expo run:ios` or an EAS build for Expo.

## Quickstart

Call `init` once, as early as you can: at the top of your app's entry file, outside any component.

```ts
import { identify, init, track } from '@pug-sh/react-native'

init('your-project-id', { apiKey: 'pub_your_public_key' })

track('checkout_started', { cartId: 'c1', total: 84.5 })
track('add_to_cart', { productId: 'sku-1', price: 9.99, currency: 'USD' })
identify('user-42', { plan: 'pro' })
```

From there the SDK tracks `app_open` and `app_close` as the app comes and goes, and `app_install` or
`app_update` on the first launch of each app version. Screens come from your navigator: see
[Screens](#screens).

Every call returns at once and never throws: failures are logged, not raised. `init` is the one
exception. It throws for a blank project id, options without an API key, an API key that is not the
project's public key (`pub_...`), or an endpoint that is not an http(s) URL. Calls made before `init` are
ignored with a warning, and so is a second `init`, such as the one Fast Refresh makes: the first
configuration stays until `destroy()`.

## Screens

With React Navigation, hand `trackNavigation` the container's ref:

```tsx
import { trackNavigation } from '@pug-sh/react-native'
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native'

const navigationRef = createNavigationContainerRef()
trackNavigation(navigationRef)

export const App = () => <NavigationContainer ref={navigationRef}>{/* your navigators */}</NavigationContainer>
```

Each time the focused route changes, the SDK tracks a `screen_view` named after the route's `name`, such
as `Product`. A screen that is already the current one is not tracked again. Every event after a screen
carries it as `$url`, and the one before as `$referrer`. `trackNavigation` returns the function that
stops it.

React Navigation reports a change after the new screen's effects have run, so an event that a screen
tracks in `useEffect` as it mounts still carries the previous screen. For it to carry the new one, name
the screen first in `useLayoutEffect`, which runs before any `useEffect`. `trackNavigation` then finds
it already current, and no second `screen_view` is tracked:

```tsx
import { screen, track } from '@pug-sh/react-native'
import { useRoute } from '@react-navigation/native'
import { useEffect, useLayoutEffect } from 'react'

const ProductScreen = () => {
  const route = useRoute()
  useLayoutEffect(() => screen(route.name), [route.name])
  useEffect(() => track('product_viewed', { productId: 'sku-1' }), [])
  return <ProductDetails />
}
```

With Expo Router, a route's name is relative to its layout, so every layout's `index.tsx` is named
`index`. Name screens from their segments instead, which are unique and hold no ids, in your root
layout:

```tsx
import { screen } from '@pug-sh/react-native'
import { Stack, useSegments } from 'expo-router'
import { useLayoutEffect } from 'react'

const RootLayout = () => {
  const name = `/${useSegments().join('/')}`
  useLayoutEffect(() => screen(name), [name])
  return <Stack />
}

export default RootLayout
```

A product page at `app/(shop)/products/[id].tsx` is then the screen `/(shop)/products/[id]`, whatever
the id. The layout effect names it before the page's own effects run, so an event the page tracks in
`useEffect` as it mounts carries it. A `useEffect` here would run after the page's, and that event
would carry the previous screen.

For an app whose screens all sit under the root layout, `trackNavigation` works with Expo Router too.
Call it in an effect, which subscribes once and unsubscribes with the function it returns:

```tsx
import { trackNavigation } from '@pug-sh/react-native'
import { Stack, useNavigationContainerRef } from 'expo-router'
import { useEffect } from 'react'

const RootLayout = () => {
  const navigationRef = useNavigationContainerRef()
  useEffect(() => trackNavigation(navigationRef), [navigationRef])
  return <Stack />
}
```

For a screen that is not a route, call `screen`:

```ts
import { screen } from '@pug-sh/react-native'

screen('Checkout')
```

Android activities and iOS view controllers are not screens here: a React Native app has one of each.
An app with native screens beside its React Native ones can set `nativeScreenViews: true` to track
those too, as the native SDKs do.

## Options

```ts
init('your-project-id', {
  apiKey: 'pub_your_public_key',
  debug: __DEV__,
  batchMaxSize: 20,
  batchMaxWaitMs: 10_000,
  defaultTrackingConsent: 'denied',
})
```

| Option | Default | |
| ------ | ------- | - |
| `apiKey` | | Required: the project's public key, `pub_...`. |
| `endpoint` | `https://api.pugs.dev` | Base URL of the Pug API. On iOS an `http` one needs an App Transport Security exception. |
| `debug` | `false` | Logs debug messages: each event tracked, sent or dropped, and why. Warnings and errors are always logged. |
| `dryRun` | `false` | Builds and logs events without sending anything; `identify` is not sent either. Consent is unaffected. |
| `batchMaxSize` | `10` | Events go out in requests of up to this many (at most 1000): once that many are queued, or `batchMaxWaitMs` after the first of them. |
| `batchMaxWaitMs` | `5000` | How long the first queued event waits for a full batch. |
| `batchMaxQueueSize` | `1000` | Beyond this many undelivered events, the oldest is dropped. |
| `sessionIdleTimeoutMs` | 30 min | A session ends this long after its last event that isn't [passive](#passive-events). |
| `sessionMaxDurationMs` | 24 h | A session ends this long after it began. |
| `defaultTrackingConsent` | `'granted'` | See [Tracking consent](#tracking-consent). |
| `persistTrackingConsent` | `true` | See [Tracking consent](#tracking-consent). |
| `autoOpenCloseEvents` | `true` | Tracks `app_open` and `app_close`, nothing else. |
| `autoInstallEvents` | `true` | Tracks `app_install` and `app_update`. |
| `nativeScreenViews` | `false` | Tracks Android activities and iOS view controllers as screens. |
| `storage` | `'files'` | `'memory'` keeps nothing on the device. |
| `logger` | | Receives the SDK's messages instead of the console, Logcat and the system log: see [Logging](#logging). |

Times are in milliseconds. Each option is set on its own; the ones left out keep their defaults. A
number out of range is logged and replaced by its default, and a `batchMaxSize` above 1000 is capped.
An option of the wrong type, or one the SDK does not know, is ignored with a warning. Options take
effect at launch, `logger` aside (see [Logging](#logging)): after a Fast Refresh, restart the app to
apply new ones.

## Tracking events

### Custom events

```ts
import { track } from '@pug-sh/react-native'

track('video_shared', { videoId: 'v1', network: 'mastodon', watched: { seconds: 31.5 } })
track('tour_booked', { tourId: 't-1' }, { immediate: true })
```

An event kind may contain letters, digits, `_`, `.` and `-`, and at most 255 characters; any other kind
is dropped with a warning, and so is `crawler_request`, which the server keeps for crawler collectors.
sdk-ios does not check the length, so there the server drops a longer one. Property values map as
follows:

| Value | Sent as |
| ----- | ------- |
| string | string, cut to 1024 UTF-8 bytes |
| boolean | boolean |
| number, a safe integer | integer |
| any other number | decimal; NaN and infinities are dropped |
| `bigint` | integer; one beyond 64 bits as a string of its digits |
| `Date` | timestamp; an invalid `Date` is dropped |
| `Duration`: an object of only `seconds` (a `bigint`, or a number with its fraction) and `nanos`, at least one of them set, or a protobuf-es v2 `Duration` | duration, to the nanosecond, which the server stores as seconds; one beyond 10,000 years is dropped, with a warning (iOS 15 aside, see below) |
| any other object, or an array | JSON text, dates as ISO strings and bigints as their digits, cut to 1024 UTF-8 bytes |
| `null`, `undefined` | left out |
| function, symbol, or an object that cannot be written as JSON | dropped, with a warning |

A key starting with `$` is reserved for auto-properties and dropped with a warning. The one exception is
[`$passive`](#passive-events). Properties are read during the call, so the object can be changed or
reused as soon as `track` returns.

The server stores a duration as a number of seconds, so durations can be summed and averaged. A
self-hosted server and events worker must be at v0.0.65 or later to accept one: an older server drops
the event (before v0.0.55, its whole batch), and an older events worker loses the whole batch. iOS 15
has no Swift `Duration`, so there a duration is sent as its number of seconds, which the server stores
alike: a double, exact to the nanosecond for about three months, and not checked against 10,000 years.
For a well-known event's duration sdk-ios then logs that it got a number.

`{ immediate: true }` sends the event on its own right away instead of with the next batch; if that
send fails it joins the queue for a retry. `{ timestamp }` sets when the event happened, in epoch
milliseconds, for an event recorded after the fact.

### Well-known events

The events Pug knows are typed: pass one of their kinds to `track` and your editor completes and checks
its properties, with the required ones required. Any other property still goes through.

```ts
track('search', { query: 'trail shoes' })
track('purchase', { productId: 'sku-1', amount: 89, currency: 'USD', orderId: 'o-1' })
track('video_play', { videoId: 'v1', positionMs: 1500 })
track('add_to_cart', { productId: 'sku-1', coupon: 'SPRING' }, { immediate: true })
```

- A duration is taken in milliseconds as `<name>Ms`, or as a `Duration` under its own name, and sent
  as a duration: `positionMs: 1500` arrives as `position: 1.5`, so it can be summed and averaged. A
  number under the duration's own name does not compile.
- A whole number given for a decimal property is sent as a decimal (`price: 10` arrives as `10.0`), so
  every event fills the same column.
- Values are sent as given: the schemas name and type the properties, but ranges and patterns are not
  enforced on the device. An event missing a required property is sent without it; with `debug: true`
  the native SDK logs which ones are missing.
- The events the SDK tracks itself are not typed: `app_open`, `app_close`, `app_install`, `app_update`
  and `screen_view`. With the automatic events turned off, `track('app_open')` and the like still work.

[`WELL_KNOWN_EVENTS.md`](WELL_KNOWN_EVENTS.md) lists every typed event and its properties.

### Passive events

Some events come while the user isn't there, such as a sync in the background. Mark one with `$passive`,
and it counts neither as a visit nor for when the user was last seen:

```ts
track('sync_done', { $passive: true })
```

It begins no session and keeps none going. If one is running, the event belongs to it.

Pug knows which well-known events are passive, such as `notification_received` and `payment_failed`, so
those need no mark. `false` makes one of them count, for example when a payment fails while the user is at
the checkout:

```ts
track('payment_failed', { $passive: false, amount: 49, currency: 'USD' })
```

- Anything but `true` or `false` is dropped with a warning, and the event counts as its kind says.
- The `app_update` that the SDK tracks is passive, since the first launch after an update can be one in
  the background. It stands outside the session that `app_open` begins.
- If you host the server yourself, update it first. An older one counts a passive event as activity, and
  shows one that comes outside a session as a session of its own.

## Automatic events

| Event | When | Option |
| ----- | ---- | ------ |
| `app_open` | The app comes to the foreground, and at `init` when it already is. | `autoOpenCloseEvents` |
| `app_close` | The app leaves the foreground. A call, Control Center or a system alert in front of it is no exit. | `autoOpenCloseEvents` |
| `screen_view` | The focused route changes (`trackNavigation`), or `screen` names a new one. | |
| `app_install` | The first launch with the SDK on this device, with `appVersion` and `installSource`. | `autoInstallEvents` |
| `app_update` | The first launch of a new app version, with `appVersion` and `previousVersion`. | `autoInstallEvents` |

`installSource` is the package name of the app that installed yours on Android, such as
`com.android.vending` for Google Play, and left out when none is recorded, as for an app installed with
`adb`. On iOS it is `com.apple` for the App Store, `com.apple.testflight` for TestFlight and the builds
Xcode installs, and `com.apple.simulator` on a simulator.

`app_install` is the first launch with the SDK on the device, so when an update of your app adds Pug,
its existing users count as installs as they launch it. When the app leaves the foreground the SDK
sends what is queued and writes its state to disk, whatever `autoOpenCloseEvents` says; on iOS it does
so in a background task, since iOS may suspend the app from then on.

## Identify, reset and sessions

```ts
import { destroy, flush, identify, reset, rotateSession } from '@pug-sh/react-native'

identify('user-42', { email: 'ada@example.com', plan: 'pro' })

reset() // On logout: a new anonymous id and session, and no user id.
rotateSession() // End the session; the next event starts a new one.
flush() // Send what is queued now, and write the SDK's state to disk.
destroy() // Stop the SDK after a final flush of at most ten seconds.
```

`identify` attaches your own user id, and optional traits, to the profile. The first call links the
events tracked anonymously so far to that user. Traits may nest objects and arrays, and are written as
JSON: dates become ISO strings and bigints their digits. A blank id, or one starting with `cookieless-`
or `crawler-` (reserved by the server), is rejected with an error in the log. An id may have at most
255 characters: Android rejects a longer one the same way, while on iOS the server refuses it and the
call fails. `identify` is never retried; a failure is logged.

Events queued before `reset()` keep the user they were tracked for, and `reset()` sends them without
waiting for the next batch. `destroy()` keeps identity, persisted consent and undelivered events for the
next `init`, which waits for the teardown to finish.

## Tracking consent

Consent is granted by default. To wait for the user's choice, start denied:

```ts
init('your-project-id', { apiKey: 'pub_your_public_key', defaultTrackingConsent: 'denied' })
```

In a component, `useTrackingConsent` tells whether to ask, and renders again once the user answers:

```tsx
import { optInTracking, optOutTracking, useTrackingConsent } from '@pug-sh/react-native'
import { Button, View } from 'react-native'

export const ConsentBanner = () => {
  const consent = useTrackingConsent()
  if (!consent?.pending) return null
  return (
    <View>
      <Button title="Accept" onPress={() => optInTracking()} />
      <Button title="Decline" onPress={() => optOutTracking()} />
    </View>
  )
}
```

It is `undefined` until the SDK has read the saved choice, then the consent in effect, `'granted'` or
`'denied'`, and whether the user has yet to choose. The component renders again when that changes: once
the choice is read, and on `optInTracking()`, `optOutTracking()` and `destroy()`. Outside a component,
`whenConsentReady()` resolves at the same moment, and runs a callback then if you pass one:

```ts
import { isConsentPending, whenConsentReady } from '@pug-sh/react-native'

const askForConsent = async () => {
  await whenConsentReady()
  if (isConsentPending()) showConsentBanner()
}
```

The choice is saved, so the banner shows only until the user answers, and an opt-out made in your
settings screen still holds after a restart.

- While consent is denied, events and `identify` are dropped, not kept for later.
- Opting out drops queued events unsent and removes the stored identity; opting in again starts a new
  anonymous identity.
- When the user opts in, the SDK tracks what consent held back: an `app_install` or `app_update` it
  could not track at launch and, if the app is in the foreground, `app_open` and a `screen_view` of the
  current screen. A consent banner on the first launch therefore loses none of them.
- If your app keeps the choice itself and calls `optInTracking()` or `optOutTracking()` on every
  launch, set `persistTrackingConsent: false`: the choice then lasts until `destroy()` or the app quits.
- `getTrackingConsent()` is the consent in effect (`'granted'` or `'denied'`), `isTrackingEnabled()`
  whether it is granted, and `isConsentPending()` whether the user has yet to choose. They answer at
  once and never wait. Right after `init`, while the SDK is still reading the saved choice, they answer
  "not known yet": `null`, `false` and `true`. `whenConsentReady()` resolves as soon as they answer for
  this user. It never rejects: where the native module is missing, as on the web, it resolves at once
  with consent unknown.

This consent is your app's own choice about analytics, as for a GDPR banner. Pug needs no App Tracking
Transparency prompt: see [Privacy](#privacy).

## Auto-properties

Every event carries these alongside its own properties, read on the device by the native SDKs:

| Property | Value |
| -------- | ----- |
| `$projectId` | The project id passed to `init`. |
| `$lib`, `$sdkVersion` | `sdk-react-native`, and this package's version. |
| `$platform` | `android` or `ios`. |
| `$os`, `$osVersion` | `Android` or `iOS`, and the release, such as `15` or `26.1`. |
| `$device`, `$deviceModel`, `$deviceManufacturer` | The model and its maker. On Android, `Build.MODEL`, such as `Pixel 9`; on iOS, the model's identifier, such as `iPhone17,1`. The server names a model it knows in `$device`, such as `iPhone 16 Pro` or `Galaxy S23 Ultra`, and keeps what the device reported in `$deviceModel`. |
| `$deviceType` | `mobile`, `tv` on Android TV, or `desktop` for an iPhone or iPad app on a Mac. |
| `$mobile` | `true` on a phone. |
| `$screenWidth`, `$screenHeight`, `$screenScale` | The screen in dp or points, in the current orientation, and its density. |
| `$locale`, `$timezone` | Such as `en-US` and `Europe/Berlin`. |
| `$appName`, `$appPackage`, `$appVersion`, `$appBuild` | From your app's manifest or Info.plist. |
| `$networkType` | `wifi`, `mobile`, `ethernet`, `vpn` (Android), `bluetooth` (Android), `other`, `none` or `unknown`. On Android only when the app holds `ACCESS_NETWORK_STATE`. |
| `$url`, `$referrer` | The current and previous screen. |

The name the user gave the device is never collected.

## Delivery and storage

- Events are queued and sent in batches, one request at a time. A request that fails for a reason that
  may pass (no network, a timeout, a server error, a captive portal) is retried with exponential
  backoff from `batchMaxWaitMs` (at least a second) up to five minutes. A request the server rejects
  for good is dropped and logged as an error. A batch the server accepts can still lose single events,
  such as one that breaks a validation rule: a warning gives the server's reasons and names the first
  three invalid events with the rules they broke.
- Undelivered events, identity and consent are kept in files the native SDKs own: under
  `noBackupFilesDir` on Android, and in Application Support, excluded from backups, on iOS. They survive
  restarts but are not restored onto another device; deleting the app deletes them. Writes are grouped
  and land within a second, and at once when the app leaves the foreground, on `flush()` and on
  `destroy()`.
- Requests are capped at 4 MiB. A single event over that, which only very large properties make, is
  dropped when tracked.
- `storage: 'memory'` keeps nothing on the device.

## Logging

The native SDKs log to Logcat under the tag `Pug` on Android, and to the system log under the subsystem
`sh.pug`, category `Pug`, on iOS (Xcode's console and Console.app show it): warnings and errors always,
debug messages with `debug: true`. What the JavaScript layer finds itself, such as an argument of the
wrong type, a property it cannot send or a missing native module, goes to the JavaScript console with a
`[Pug]` prefix.

A `logger` receives both instead, unprefixed, in JavaScript: the native SDKs' messages arrive a moment
after the call that caused them, and never hold event properties or traits. `console` is one, which
puts the native messages beside your app's own logs:

```ts
init('your-project-id', { apiKey: 'pub_your_public_key', logger: console })
```

A logger has `debug(message)`, `warn(message, error?)` and `error(message, error?)`, where `error` is
what failed: a JavaScript error, or a native one's description, on Android with its stack trace when the
message is an error. One that throws loses that message, and the first such failure is reported to the
console, with the message.

A logger must not call Pug: the native messages about that call reach it a moment later, so a logger
that tracks what it receives never stops, since with `debug: true` every event is logged. Only this
package's own messages caused while a logger logs go to the console instead.

Each `init` replaces the logger, so a new one takes over at a Fast Refresh. The native SDKs, though,
keep the logger they start with, like their other options: a `logger` first passed to a later `init`
gets only this package's messages, and the native warning that this `init` was ignored, until
`destroy()` and a new `init`, or a restart. While no native SDK runs, as before `init` or after
`destroy()`, the native messages go to Logcat and the system log, as they do after a reload until the
next `init` asks for them again.

## With sdk-android or sdk-ios in the same app

- **Android:** an app that also uses `sh.pug:android` directly shares one SDK with this package, since
  Gradle resolves a single version of it (the newest asked for). Whichever `init` runs first configures
  it; the other is ignored with a warning.
- **iOS:** this package compiles its own copy of sdk-ios, so do not also add sdk-ios to the app. The two
  copies would run side by side on the same files, each tracking its own automatic events.

## Privacy

On iOS, sdk-ios's privacy manifest comes with the pod, and Xcode adds it to your app's privacy report.
It declares the data the SDK collects for analytics, linked to the user and used for no tracking:
product interaction (the events), the user id that `identify` passes, and a device id, the anonymous id
the SDK gives each install. The SDK reads no advertising identifier, `identifierForVendor` or device
name, so it needs no App Tracking Transparency prompt. On Android the SDK declares only the `INTERNET`
permission. Your app store privacy answers still cover what your own events and traits carry, such as
purchases or an email address.

## Example app

[`example/`](example) is an Expo Router app that uses each part of the API once: custom and typed
events, screens named from Expo Router's segments, identify, reset and consent. From the repository:

```bash
bun install
cd example
bunx expo run:ios   # or: bunx expo run:android
```

It runs in dry run, logging events to the Metro console without sending them, until you set a project
in `example/.env.local`:

```bash
EXPO_PUBLIC_PUG_PROJECT_ID=your-project-id
EXPO_PUBLIC_PUG_API_KEY=pub_your_public_key
# Optional. The iOS simulator reaches a backend on your Mac at http://localhost:8080 and the Android
# emulator at http://10.0.2.2:8080.
EXPO_PUBLIC_PUG_ENDPOINT=https://api.pugs.dev
```

## Development

`make check` is done on a Mac with a JDK (`JAVA_HOME`) and the Swift tools: formatting, types, the
tests, dead code, the build, the spec under React Native's codegen, the package's contents, and the
native glue's decoding on the JVM and under SwiftPM. CI runs the same and also builds the example app
for Android and iOS, which no local target does. `make protos` regenerates the typed events from
`proto/`, and `make vendor-ios` re-vendors sdk-ios. [`RELEASING.md`](RELEASING.md) has the release
steps.

## License

[MIT](LICENSE)
