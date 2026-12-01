import { DURATION_FIELDS } from './generated/well-known-events.js'
import { log } from './log.js'
import type { JsonValue, Properties, Traits } from './types.js'

/**
 * A property as it crosses to native: the bridge turns every number into a double and a Date into an
 * empty object, so each value travels with its type. `I` is a bigint's digits; `t` epoch milliseconds;
 * `D` a duration's whole seconds and nanoseconds, both of its sign.
 */
type BridgeValue =
  | readonly ['s', string]
  | readonly ['b', boolean]
  | readonly ['i', number]
  | readonly ['I', string]
  | readonly ['d', number]
  | readonly ['t', number]
  | readonly ['D', readonly [number, number]]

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

const NANOS_PER_SECOND = 1_000_000_000n
const NANOS_PER_MILLISECOND = 1_000_000n

// Number() rounds seconds past 2^53, which lie far beyond the ±10,000 years a duration can span anyway.
const durationValue = (nanos: bigint): BridgeValue => [
  'D',
  [Number(nanos / NANOS_PER_SECOND), Number(nanos % NANOS_PER_SECOND)],
]

// Split before scaling, so the fraction keeps its precision, as @pug-sh/browser reads a number of seconds.
const toNanos = (value: number, unit: bigint): bigint => {
  const whole = Math.trunc(value)
  return BigInt(whole) * unit + BigInt(Math.round((value - whole) * Number(unit)))
}

type DurationFields = { seconds?: unknown; nanos?: unknown }

// @pug-sh/browser's rule: a protobuf-es Duration, or a plain object of only a bigint or number `seconds`
// and a number `nanos`, at least one of them set.
const isDuration = (value: object): value is DurationFields => {
  if ((value as { $typeName?: unknown }).$typeName === 'google.protobuf.Duration') return true
  const proto: unknown = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  const { seconds, nanos } = value as DurationFields
  return (
    Object.keys(value).every(key => key === 'seconds' || key === 'nanos') &&
    (seconds !== undefined || nanos !== undefined) &&
    (seconds === undefined || typeof seconds === 'bigint' || typeof seconds === 'number') &&
    (nanos === undefined || typeof nanos === 'number')
  )
}

const encodeDuration = ({ seconds = 0n, nanos = 0 }: DurationFields): Encoded => {
  if (typeof nanos !== 'number' || !Number.isFinite(nanos)) return { dropped: 'its nanos is not a finite number' }
  const extra = BigInt(Math.round(nanos))
  if (typeof seconds === 'bigint') return durationValue(seconds * NANOS_PER_SECOND + extra)
  if (typeof seconds === 'number' && Number.isFinite(seconds)) {
    return durationValue(toNanos(seconds, NANOS_PER_SECOND) + extra)
  }
  return { dropped: 'its seconds is not a finite number' }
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
      if (typeof value === 'object' && isDuration(value)) return encodeDuration(value)
      const json = toJson(value)
      return json === undefined ? { dropped: 'it cannot be written as JSON' } : ['s', json]
    }
  }
}

/**
 * The properties of `track(kind, props)` for the bridge. A well-known event's duration is taken as
 * `<name>Ms` in milliseconds, or else as a `Duration` under `<name>`, and sent as `<name>`, a duration;
 * everything else is mapped by its JS type.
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
          out[name] = durationValue(toNanos(value, NANOS_PER_MILLISECOND))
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
    try {
      const encoded = encodeValue(props[name])
      if (encoded === undefined) continue
      if (ownDurations.has(name)) log.warn(`Property "${name}" of ${call} was dropped: ${name}Ms is set too`)
      else if ('dropped' in encoded) log.warn(`Property "${name}" of ${call} was dropped: ${encoded.dropped}`)
      else out[name] = encoded
    } catch {
      log.warn(`Property "${name}" of ${call} was dropped: reading it threw`)
    }
  }
  return out
}

/** The traits of `identify()` as JSON text: nested ones are kept, unlike properties. */
export const encodeTraits = (traits: Traits): string => {
  const out: { [key: string]: JsonValue } = {}
  let keys: string[]
  try {
    keys = Object.keys(traits)
  } catch {
    log.warn('The traits could not be read')
    return '{}'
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
  // JSON.stringify escapes a lone surrogate, as in a string cut through an emoji, and iOS's JSONSerialization
  // rejects that escape and with it every trait: it goes as U+FFFD, what the bridge makes of one in a string.
  // An escaped backslash is matched whole, so the text after it is not read as an escape.
  return JSON.stringify(out).replace(/\\(\\|ud[89a-f][0-9a-f]{2})/g, (escape, body: string) =>
    body === '\\' ? escape : '\ufffd',
  )
}
