import { DURATION_FIELDS } from './generated/well-known-events.js'
import { log } from './log.js'
import type { JsonValue, Properties, Traits } from './types.js'

/**
 * A property as it crosses to native: the bridge turns every number into a double and a Date into an
 * empty object, so each value travels with its type. `I` is a bigint's digits; `t` epoch milliseconds.
 */
type BridgeValue =
  | readonly ['s', string]
  | readonly ['b', boolean]
  | readonly ['i', number]
  | readonly ['I', string]
  | readonly ['d', number]
  | readonly ['t', number]

export type BridgeProperties = { [key: string]: BridgeValue }

type Encoded = BridgeValue | { readonly dropped: string } | undefined

// JSON.stringify semantics, which sdk-android's HostJson follows too, plus a bigint as its digits.
const toJson = (value: unknown): string | undefined => {
  try {
    const text = JSON.stringify(value, (_key, item: unknown) => (typeof item === 'bigint' ? item.toString() : item))
    return typeof text === 'string' ? text : undefined
  } catch {
    return undefined
  }
}

const encodeValue = (value: unknown): Encoded => {
  switch (typeof value) {
    case 'string':
      return ['s', value]
    case 'boolean':
      return ['b', value]
    // NaN and the infinities go as decimals too: the native SDKs drop them, with their own warning.
    case 'number':
      return Number.isSafeInteger(value) ? ['i', value] : ['d', value]
    case 'bigint':
      return ['I', value.toString()]
    case 'function':
      return { dropped: 'a function is not a property value' }
    case 'symbol':
      return { dropped: 'a symbol is not a property value' }
    case 'undefined':
      return undefined
    default: {
      if (value === null) return undefined
      if (value instanceof Date) {
        const millis = value.getTime()
        return Number.isFinite(millis) ? ['t', millis] : { dropped: 'it is an invalid Date' }
      }
      const json = toJson(value)
      return json === undefined ? { dropped: 'it cannot be written as JSON' } : ['s', json]
    }
  }
}

/** A duration in options.proto's text form, seconds with a trailing `s`, as sdk-android writes it. */
export const durationText = (millis: number): string => {
  const rounded = Math.round(millis)
  const sign = rounded < 0 ? '-' : ''
  const whole = Math.abs(rounded)
  const seconds = Math.floor(whole / 1000)
  const fraction = whole % 1000
  if (fraction === 0) return `${sign}${seconds}s`
  return `${sign}${seconds}.${String(fraction).padStart(3, '0').replace(/0+$/, '')}s`
}

/**
 * The properties of `track(kind, props)` for the bridge. A well-known event's duration is taken as
 * `<name>Ms` and sent as `<name>` in seconds text; everything else is mapped by its JS type.
 */
export const encodeProperties = (kind: string, props: Properties): BridgeProperties => {
  const call = `track('${kind}')`
  const out: BridgeProperties = {}
  let keys: string[]
  try {
    keys = Object.keys(props)
  } catch {
    log.warn(`The properties of ${call} could not be read`)
    return out
  }
  const durations = new Set(DURATION_FIELDS[kind] ?? [])
  const durationProps = new Map([...durations].map(name => [`${name}Ms`, name]))
  const ownDurations = new Set<string>()
  for (const key of keys) {
    try {
      const name = durationProps.get(key)
      const value = props[key]
      if (name !== undefined) {
        if (typeof value === 'number' && Number.isFinite(value)) {
          out[name] = ['s', durationText(value)]
          ownDurations.add(name)
        } else if (value !== undefined && value !== null) {
          log.warn(`Property "${key}" of ${call} was dropped: it must be a finite number of milliseconds`)
        }
        continue
      }
      if (durations.has(key)) {
        // Decided once every key is read, since the typed duration may come later in the object.
        continue
      }
      const encoded = encodeValue(value)
      if (encoded === undefined) continue
      if ('dropped' in encoded) log.warn(`Property "${key}" of ${call} was dropped: ${encoded.dropped}`)
      else out[key] = encoded
    } catch {
      log.warn(`Property "${key}" of ${call} was dropped: reading it threw`)
    }
  }
  for (const name of durations) {
    if (!keys.includes(name)) continue
    if (ownDurations.has(name)) {
      log.warn(`Extra "${name}" of ${call} was dropped: the event's own ${name} is set`)
      continue
    }
    try {
      const encoded = encodeValue(props[name])
      if (encoded === undefined) continue
      if ('dropped' in encoded) log.warn(`Property "${name}" of ${call} was dropped: ${encoded.dropped}`)
      else out[name] = encoded
    } catch {
      log.warn(`Property "${name}" of ${call} was dropped: reading it threw`)
    }
  }
  return out
}

/** The traits of `identify()` as JSON values: nested ones are kept, unlike properties. */
export const encodeTraits = (traits: Traits): { [key: string]: JsonValue } => {
  const out: { [key: string]: JsonValue } = {}
  let keys: string[]
  try {
    keys = Object.keys(traits)
  } catch {
    log.warn('The traits could not be read')
    return out
  }
  for (const key of keys) {
    try {
      const value: unknown = traits[key]
      if (value === undefined) continue
      // sdk-android's TraitsMapper drops a top-level non-finite number; nested ones become null, as in JSON.
      if (typeof value === 'number' && !Number.isFinite(value)) {
        log.warn(`Trait "${key}" was dropped: it is not a finite number`)
        continue
      }
      if (typeof value === 'function' || typeof value === 'symbol') {
        log.warn(`Trait "${key}" was dropped: a ${typeof value} is not a trait value`)
        continue
      }
      if (value instanceof Date && !Number.isFinite(value.getTime())) {
        log.warn(`Trait "${key}" was dropped: it is an invalid Date`)
        continue
      }
      const json = toJson(value)
      if (json === undefined) {
        log.warn(`Trait "${key}" was dropped: it cannot be written as JSON`)
        continue
      }
      out[key] = JSON.parse(json) as JsonValue
    } catch {
      log.warn(`Trait "${key}" was dropped: reading it threw`)
    }
  }
  return out
}
