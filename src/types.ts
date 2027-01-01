import type { WellKnownEventPropsMap } from './generated/well-known-events.js'

export type { WellKnownEventPropsMap }

/** A JSON value: what traits hold, and what an object or array property is sent as. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

// A protobuf-es Duration's tag, and no `toJSON`: Temporal's and Luxon's durations have one, which would
// send them as JSON text.
interface DurationTag {
  readonly $typeName?: 'google.protobuf.Duration' | undefined
  toJSON?: never
}

/**
 * A duration as protobuf's Duration holds it, which a protobuf-es v2 `Duration` is too: `seconds` (a
 * `bigint`, or a number, fraction included) and `nanos`, each 0 when left out, but not both. Sent to the
 * nanosecond as a duration, which the server stores in seconds.
 */
export type Duration = DurationTag &
  ({ seconds: bigint | number; nanos?: number | undefined } | { seconds?: bigint | number | undefined; nanos: number })

/**
 * A property value `track()` sends: a JSON value, a `bigint` (an integer), a `Date` (a timestamp) or a
 * `Duration`. An object of only `seconds` and `nanos` is a duration; inside another value it is JSON.
 */
export type PropValue = JsonValue | bigint | Date | Duration | undefined

interface PassiveProp {
  /**
   * `true` for an event that can come while the user isn't there, such as a sync in the background. It begins no
   * session, keeps none going, and doesn't count for when the user was last seen. Some well-known events are
   * passive without it, and `false` makes one count, such as a `payment_failed` while the user is paying.
   */
  readonly $passive?: boolean | undefined
}

/** An event's properties. Keys starting with `$`, all but `$passive`, are reserved for auto-properties and dropped. */
export type Properties = { [key: string]: PropValue } & PassiveProp

/** A profile's traits for `identify()`, kept nested as JSON. */
export type Traits = { [key: string]: JsonValue | bigint | Date | undefined }

/**
 * Receives the SDK's messages in place of the console, Logcat and the system log: those of this package
 * and of the native SDKs, which may arrive a moment after the call that caused them. `error` is what
 * failed, a JavaScript error or a native one's description, on Android with its stack trace when the
 * message is an error. `console` is a logger. It must not call Pug, since the native messages about that
 * call would reach it in turn.
 */
export interface Logger {
  // Properties rather than methods, whose parameters TypeScript checks loosely: a logger that takes only an
  // Error is refused, since a native error arrives as its description.
  /** Only with `debug: true`. */
  debug: (message: string) => void
  warn: (message: string, error?: unknown) => void
  error: (message: string, error?: unknown) => void
}

/** The well-known events `track()` types. */
export type WellKnownEventName = keyof WellKnownEventPropsMap

/**
 * The properties `track()` takes for an event: a well-known event's typed ones plus any extras, or any
 * properties for a custom event.
 *
 * The `[E] extends [...]` tuple and the `E & WellKnownEventName` intersection look like no-ops, but both
 * defer expanding the union of every well-known name: without them, a wrapper forwarding its own type
 * parameter fails with TS2590, as sdk-browser found.
 */
export type TrackEventProps<E extends string> = [E] extends [WellKnownEventName]
  ? WellKnownEventPropsMap[E & WellKnownEventName] & Properties
  : Properties

/** Options for one event. */
export interface TrackOptions {
  /** Sends the event on its own right away instead of with the next batch. */
  immediate?: boolean | undefined
  /** When the event happened, in epoch milliseconds; the time of the call when left out. */
  timestamp?: number | undefined
}

/**
 * The arguments `track()` takes after the kind: the properties, which are required when the event has a
 * required one, and the options. A wrapper that forwards to `track()` takes these too.
 */
export type TrackArgs<E extends string> =
  {} extends TrackEventProps<E>
    ? [props?: TrackEventProps<E>, options?: TrackOptions]
    : [props: TrackEventProps<E>, options?: TrackOptions]

/**
 * The `track()` signature: well-known kinds get typed, autocompleted properties, any other string is a
 * custom event. One conditional signature rather than overloads, as in sdk-browser: with a permissive
 * fallback overload, a wrong type on a known property would match the fallback and compile.
 */
export type TrackFn = <E extends WellKnownEventName | (string & {})>(event: E, ...args: TrackArgs<E>) => void

/** Tracking consent: granted, or denied by the user. */
export type TrackingConsent = 'granted' | 'denied'

/** What `useTrackingConsent()` answers once the SDK knows the consent. */
export interface TrackingConsentState {
  /** The consent in effect. */
  consent: TrackingConsent
  /** Whether the user has yet to choose: the cue for a consent prompt. */
  pending: boolean
}

/** Options for `init()`. Left out, each keeps the native SDKs' default. */
export interface InitOptions {
  /** The project's public API key, `pub_...`. */
  apiKey: string
  /** Base URL of the Pug API. Default `https://api.pugs.dev`. */
  endpoint?: string | undefined
  /** Logs debug messages: to the `logger` when there is one, else to Logcat or the system log. Default false. */
  debug?: boolean | undefined
  /** Builds and logs events without sending anything. Default false. */
  dryRun?: boolean | undefined
  /** Events per request, at most 1000. Default 10. */
  batchMaxSize?: number | undefined
  /** How long the first queued event waits for a full batch. Default 5000. */
  batchMaxWaitMs?: number | undefined
  /** Beyond this many undelivered events, the oldest is dropped. Default 1000. */
  batchMaxQueueSize?: number | undefined
  /** A session ends this long after its last event that isn't passive. Default 30 minutes. */
  sessionIdleTimeoutMs?: number | undefined
  /** A session ends this long after it began. Default 24 hours. */
  sessionMaxDurationMs?: number | undefined
  /** Consent until the user chooses. Default `'granted'`. */
  defaultTrackingConsent?: TrackingConsent | undefined
  /** Stores the user's choice for the next launch. Default true. */
  persistTrackingConsent?: boolean | undefined
  /** Tracks `app_open` and `app_close`. Default true. */
  autoOpenCloseEvents?: boolean | undefined
  /** Tracks `app_install` and `app_update`. Default true. */
  autoInstallEvents?: boolean | undefined
  /**
   * Tracks Android activities and iOS view controllers as screens, for apps with native screens beside
   * React Native ones. Default false: an app that is all React Native has one of each, so its screens
   * come from `trackNavigation()` and `screen()`.
   */
  nativeScreenViews?: boolean | undefined
  /** `'memory'` keeps nothing on the device. Default `'files'`. */
  storage?: 'files' | 'memory' | undefined
  /** Receives the SDK's messages instead of the console, Logcat and the system log. */
  logger?: Logger | undefined
}

/** What `trackNavigation()` needs of a React Navigation container ref, which Expo Router's is too. */
export interface NavigationRefLike {
  isReady(): boolean
  getCurrentRoute(): { name: string } | undefined
  addListener(type: 'ready' | 'state', listener: () => void): () => void
}
