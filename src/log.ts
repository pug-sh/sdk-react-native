import type { Logger } from './types.js'

// What the JS layer reports itself, and the native SDKs' messages once the `logger` option asks for them.
// A host can replace `console` with something that throws, and a log line must never break a call.

const PREFIX = '[Pug] '

type Level = 'debug' | 'warn' | 'error'

let logger: Logger | undefined
let failureReported = false
let delivering = false

export const setLogger = (next: Logger | undefined): void => {
  logger = next
  failureReported = false
}

const toConsole = (level: Level, message: string, cause: unknown): void => {
  try {
    if (cause === undefined) console[level](PREFIX + message)
    else console[level](PREFIX + message, cause)
  } catch {}
}

const emit = (level: Level, message: string, cause: unknown): void => {
  const target = logger
  // A logger that calls Pug, which logs, would otherwise recurse until the stack overflows.
  if (target === undefined || delivering) {
    toConsole(level, message, cause)
    return
  }
  delivering = true
  try {
    if (level === 'debug') target.debug(message)
    else if (cause === undefined) target[level](message)
    else target[level](message, cause)
  } catch (failure) {
    if (!failureReported) {
      failureReported = true
      toConsole('warn', `The logger threw on "${message}"; its failing messages are dropped`, failure)
    }
  } finally {
    delivering = false
  }
}

export const log = {
  debug: (message: string): void => emit('debug', message, undefined),
  warn: (message: string, cause?: unknown): void => emit('warn', message, cause),
  error: (message: string, cause?: unknown): void => emit('error', message, cause),
} as const
