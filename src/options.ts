import { log } from './log.js'
import type { InitOptions } from './types.js'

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

const STORAGE: Rule = {
  check: value => value === 'files' || value === 'memory',
  reason: 'it must be "files" or "memory"',
}

/**
 * The options set in [options], checked by type, for the native glue. Unset ones are not sent, so the
 * native SDKs' defaults stay the only ones; activities and view controllers are not screens unless
 * `nativeScreenViews` says so.
 */
export const toNativeOptions = (options: InitOptions): NativeOptions => {
  const out: NativeOptions = { apiKey: options.apiKey, autoScreenViews: false, memoryStorage: false }
  const fields = out as unknown as Record<string, unknown>
  for (const [key, value] of Object.entries(options)) {
    if (key === 'apiKey') continue
    const rule = PASSED.get(key) ?? (key === 'nativeScreenViews' ? BOOLEAN : key === 'storage' ? STORAGE : undefined)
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
    else fields[key] = value
  }
  return out
}
