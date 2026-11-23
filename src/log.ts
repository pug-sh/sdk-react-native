// What the JS layer reports itself. The native SDKs log their own messages to Logcat or the system log.
// A host can replace `console` with something that throws, and a log line must never break a call.

const PREFIX = '[Pug] '

export const log = {
  warn: (message: string): void => {
    try {
      console.warn(PREFIX + message)
    } catch {}
  },
  error: (message: string, cause?: unknown): void => {
    try {
      if (cause === undefined) console.error(PREFIX + message)
      else console.error(PREFIX + message, cause)
    } catch {}
  },
} as const
