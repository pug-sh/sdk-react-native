import { log } from './log.js'
import type { InitOptions, Logger } from './types.js'
import { SDK_NAME, SDK_VERSION } from './version.js'

/** `init()`'s options as the native glue reads them: Android's names, in milliseconds. */
export interface NativeOptions {
  apiKey: string
  endpoint?: string
  debug?: boolean
  dryRun?: boolean
  batchMaxSize?: number
  batchMaxWaitMs?: number
  batchMaxQueueSize?: number
  sessionIdleTimeoutMs?: number
  sessionMaxDurationMs?: number
  defaultTrackingConsent?: 'granted' | 'denied'
  persistTrackingConsent?: boolean
  autoOpenCloseEvents?: boolean
  autoInstallEvents?: boolean
  autoScreenViews: boolean
  memoryStorage: boolean
  logger?: true
  /** This package, which the native SDKs name in `$lib` and `$sdkVersion` in place of themselves. */
  wrapperName: string
  wrapperVersion: string
}

interface Rule {
  readonly check: (value: unknown) => boolean
  readonly reason: string
}

const BOOLEAN: Rule = { check: value => typeof value === 'boolean', reason: 'it must be a boolean' }
const NUMBER: Rule = {
  check: value => typeof value === 'number' && Number.isFinite(value),
  reason: 'it must be a finite number',
}
const STRING: Rule = { check: value => typeof value === 'string', reason: 'it must be a string' }

// The options passed through under their own names. Ranges are the native SDKs' to check: they log a
// number out of range and keep their default.
const PASSED = new Map<string, Rule>([
  ['endpoint', STRING],
  ['debug', BOOLEAN],
  ['dryRun', BOOLEAN],
  ['batchMaxSize', NUMBER],
  ['batchMaxWaitMs', NUMBER],
  ['batchMaxQueueSize', NUMBER],
  ['sessionIdleTimeoutMs', NUMBER],
  ['sessionMaxDurationMs', NUMBER],
  [
    'defaultTrackingConsent',
    { check: value => value === 'granted' || value === 'denied', reason: 'it must be "granted" or "denied"' },
  ],
  ['persistTrackingConsent', BOOLEAN],
  ['autoOpenCloseEvents', BOOLEAN],
  ['autoInstallEvents', BOOLEAN],
])

// A getter that throws makes it no logger, rather than an error out of init().
const isLogger = (value: unknown): value is Logger => {
  try {
    if (typeof value !== 'object' || value === null) return false
    const { debug, warn, error } = value as { [key: string]: unknown }
    return typeof debug === 'function' && typeof warn === 'function' && typeof error === 'function'
  } catch {
    return false
  }
}

// The options this package maps rather than passes through.
const MAPPED = new Map<string, Rule>([
  ['nativeScreenViews', BOOLEAN],
  ['storage', { check: value => value === 'files' || value === 'memory', reason: 'it must be "files" or "memory"' }],
  ['logger', { check: isLogger, reason: 'it must have debug, warn and error functions' }],
])

/** The `logger` option, when it is one. */
export const loggerOf = (options: InitOptions): Logger | undefined => {
  try {
    const { logger } = options
    return isLogger(logger) ? logger : undefined
  } catch {
    return undefined
  }
}

/**
 * The options set in [options], checked by type, for the native glue. Unset ones are not sent, so the
 * native SDKs' defaults stay the only ones; activities and view controllers are not screens unless
 * `nativeScreenViews` says so. A `logger` cannot cross the bridge: [nativeLogs] asks for the native
 * messages instead, once JavaScript listens for them.
 */
export const toNativeOptions = (options: InitOptions, nativeLogs: boolean): NativeOptions => {
  const out: NativeOptions = {
    apiKey: options.apiKey,
    autoScreenViews: false,
    memoryStorage: false,
    wrapperName: SDK_NAME,
    wrapperVersion: SDK_VERSION,
  }
  const fields = out as unknown as Record<string, unknown>
  for (const [key, value] of Object.entries(options)) {
    if (key === 'apiKey') continue
    const rule = PASSED.get(key) ?? MAPPED.get(key)
    if (rule === undefined) {
      log.warn(`Unknown init() option "${key}" was ignored`)
      continue
    }
    if (value === undefined) continue
    if (!rule.check(value)) {
      log.warn(`init() option "${key}" was ignored: ${rule.reason}`)
      continue
    }
    if (key === 'nativeScreenViews') out.autoScreenViews = value === true
    else if (key === 'storage') out.memoryStorage = value === 'memory'
    else if (key !== 'logger') fields[key] = value
  }
  if (nativeLogs) out.logger = true
  return out
}
