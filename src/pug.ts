import { useSyncExternalStore } from 'react'
import { log, setLogger } from './log.js'
import type { Spec } from './NativePugReactNative.js'
import { nativeModule } from './native.js'
import { loggerOf, toNativeOptions } from './options.js'
import type {
  InitOptions,
  Properties,
  TrackFn,
  TrackingConsent,
  TrackingConsentState,
  TrackOptions,
  Traits,
} from './types.js'
import { encodeProperties, encodeTraits } from './values.js'

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Runs [body] against the native module and never throws into the app: without the module the call is
// a no-op answering [fallback], and anything thrown is logged under [name].
const call = <T>(name: string, fallback: T, body: (native: Spec) => T): T => {
  try {
    const native = nativeModule()
    return native === null ? fallback : body(native)
  } catch (error) {
    log.error(`${name}() failed`, error)
    return fallback
  }
}

// What useTrackingConsent() renders from. The getters are read only once the native SDK knows the consent,
// since it warns about a read before then. [consentVersion] moves whenever the consent may have changed,
// and [consentGeneration] with each destroy(), so the read an earlier init() waited for cannot mark the
// next one's consent known.
let consentKnown = false
let consentGeneration = 0
let consentVersion = 0
const consentListeners = new Set<() => void>()

const consentChanged = (known: boolean): void => {
  consentKnown = known
  consentVersion += 1
  for (const listener of consentListeners) {
    try {
      listener()
    } catch (error) {
      log.error('useTrackingConsent() failed', error)
    }
  }
}

// The native SDK's readiness as a promise that never rejects: it resolves once the consent getters answer
// for this user, or at once, with consent unknown, without the native module or when the native call fails.
const consentReady = (name: string): Promise<void> =>
  new Promise<void>(resolve => {
    const ready = call(name, null, native => native.whenConsentReady())
    if (ready === null) {
      resolve()
      return
    }
    ready.then(resolve, (error: unknown) => {
      log.error(`${name}() failed`, error)
      resolve()
    })
  })

let listeningToNative = false

// Once per JS runtime: the glue sends to this listener until the React instance goes, even after an init()
// without a logger, and log.ts gives each message to the logger set last, or the console.
const listenToNativeLogs = (native: Spec): boolean => {
  if (listeningToNative) return true
  try {
    native.onLog(({ level, message, error }) => {
      if (level === 'debug') log.debug(message)
      else if (level === 'error') log.error(message, error)
      else log.warn(message, error)
    })
    listeningToNative = true
  } catch (error) {
    log.error("The logger cannot receive the native SDK's messages", error)
  }
  return listeningToNative
}

/**
 * Starts the SDK for [projectId]. Call it once, at startup; a second call is ignored by the native SDK
 * with a warning. Throws, synchronously, for a blank project id, options without an API key, or what the
 * native SDK rejects (a key that is not a public `pub_...` one, an endpoint that is not an http(s) URL).
 */
export const init = (projectId: string, options: InitOptions): void => {
  if (typeof projectId !== 'string' || projectId.trim() === '') {
    throw new Error('Pug: init() needs a projectId')
  }
  if (!isObject(options) || typeof options.apiKey !== 'string' || options.apiKey.trim() === '') {
    throw new Error('Pug: init() needs options with an apiKey')
  }
  // First, so the logger hears what init() itself reports.
  const logger = loggerOf(options)
  setLogger(logger)
  const rejected = call('init', null, native => {
    const nativeLogs = logger !== undefined && listenToNativeLogs(native)
    return native.configure(projectId, toNativeOptions(options, nativeLogs))
  })
  if (typeof rejected === 'string') throw new Error(rejected)
  const generation = consentGeneration
  consentReady('init').then(() => {
    if (generation === consentGeneration) consentChanged(true)
  })
}

const timestampOf = (options: TrackOptions | undefined): number | null => {
  const timestamp: unknown = isObject(options) ? options.timestamp : undefined
  if (timestamp === undefined) return null
  if (typeof timestamp === 'number' && Number.isFinite(timestamp)) return timestamp
  log.warn('track() option "timestamp" was ignored: it must be a finite number of epoch milliseconds')
  return null
}

/** Tracks an event. Well-known kinds take typed properties; any other kind is a custom event. */
export const track: TrackFn = (event: string, props?: Properties, options?: TrackOptions) => {
  call('track', undefined, native => {
    if (typeof event !== 'string') {
      log.warn('track() was dropped: the event kind must be a string')
      return
    }
    let properties: object | null = null
    if (isObject(props)) properties = encodeProperties(event, props)
    else if (props != null) log.warn(`track('${event}') properties were ignored: they must be an object`)
    native.track(event, properties, isObject(options) && options.immediate === true, timestampOf(options))
  })
}

/** Identifies the user as [externalId], your own user id, with optional [traits]. */
export const identify = (externalId: string, traits?: Traits): void => {
  call('identify', undefined, native => {
    if (typeof externalId !== 'string') {
      log.warn('identify() was dropped: the external id must be a string')
      return
    }
    let encoded: string | null = null
    if (isObject(traits)) encoded = JSON.stringify(encodeTraits(traits))
    else if (traits != null) log.warn('identify() traits were ignored: they must be an object')
    native.identify(externalId, encoded)
  })
}

/** Records that the screen [name] is showing: a `screen_view` unless it already is the current one. */
export const screen = (name: string): void => {
  call('screen', undefined, native => {
    if (typeof name !== 'string') {
      log.warn('screen() was dropped: the screen name must be a string')
      return
    }
    native.screen(name)
  })
}

/** For a logout: a new anonymous id and session, and no user id. */
export const reset = (): void => {
  call('reset', undefined, native => {
    native.reset()
  })
}

/** Ends the current session; the next event starts a new one. */
export const rotateSession = (): void => {
  call('rotateSession', undefined, native => {
    native.rotateSession()
  })
}

/** Sends what is queued now, and writes the SDK's state to disk. */
export const flush = (): void => {
  call('flush', undefined, native => {
    native.flush()
  })
}

/** Stops the SDK after a final flush of at most ten seconds; the next `init()` waits for it. */
export const destroy = (): void => {
  call('destroy', undefined, native => {
    native.destroy()
    consentGeneration += 1
    consentChanged(false)
  })
}

/** Grants tracking consent. */
export const optInTracking = (): void => {
  call('optInTracking', undefined, native => {
    native.optInTracking()
    consentChanged(true)
  })
}

/** Denies tracking consent: queued events are dropped and the stored identity removed. */
export const optOutTracking = (): void => {
  call('optOutTracking', undefined, native => {
    native.optOutTracking()
    consentChanged(true)
  })
}

/** The consent in effect, or null while it is not known yet (see `whenConsentReady()`). */
export const getTrackingConsent = (): TrackingConsent | null =>
  call('getTrackingConsent', null, native => {
    const consent = native.getTrackingConsent()
    return consent === 'granted' || consent === 'denied' ? consent : null
  })

/** Whether consent is granted. False while it is not known yet. */
export const isTrackingEnabled = (): boolean => call('isTrackingEnabled', false, native => native.isTrackingEnabled())

/** Whether the user has yet to choose: the cue for a consent prompt. True while consent is not known yet. */
export const isConsentPending = (): boolean => call('isConsentPending', true, native => native.isConsentPending())

/**
 * Resolves once the consent getters answer for this user, after the SDK has read the stored choice, and
 * runs [callback] then if one is given. It never rejects: without the native module, or if the native call
 * fails, it resolves at once with consent unknown. Before `init()` the native SDK ignores it, and it never
 * resolves.
 */
export const whenConsentReady = async (callback?: () => void): Promise<void> => {
  const run = typeof callback === 'function' ? callback : undefined
  if (callback !== undefined && run === undefined) {
    log.warn('whenConsentReady() callback was ignored: it must be a function')
  }
  await consentReady('whenConsentReady')
  if (run === undefined) return
  try {
    run()
  } catch (error) {
    log.error('whenConsentReady() callback failed', error)
  }
}

const subscribeToConsent = (listener: () => void): (() => void) => {
  consentListeners.add(listener)
  return () => {
    consentListeners.delete(listener)
  }
}

let consentSnapshot: TrackingConsentState | undefined
let consentSnapshotVersion = -1

// Reads the getters at most once per change, and answers the same object while they answer the same, as
// useSyncExternalStore needs.
const readConsent = (): TrackingConsentState | undefined => {
  if (consentSnapshotVersion !== consentVersion) {
    consentSnapshotVersion = consentVersion
    const consent = consentKnown ? getTrackingConsent() : null
    const pending = consent !== null && isConsentPending()
    if (consent === null) consentSnapshot = undefined
    else if (
      consentSnapshot === undefined ||
      consentSnapshot.consent !== consent ||
      consentSnapshot.pending !== pending
    )
      consentSnapshot = { consent, pending }
  }
  return consentSnapshot
}

/**
 * The tracking consent, for a component to render from: `undefined` until the SDK has read the user's
 * stored choice, then the consent in effect and whether the user has yet to choose. The component renders
 * again when that changes: once the choice is read, and on `optInTracking()`, `optOutTracking()` and
 * `destroy()`.
 */
export const useTrackingConsent = (): TrackingConsentState | undefined =>
  useSyncExternalStore(subscribeToConsent, readConsent, readConsent)
