// A stand-in for the Turbo Module, for tests only: every method records its calls and answers as a
// started native SDK with consent granted would.
import { vi } from 'vitest'

type LogMessage = { level: string; message: string; error?: string }
type LogListener = (message: LogMessage) => void

export const fakeNative = () => {
  const logListeners = new Set<LogListener>()
  return {
    ...methods(),
    onLog: vi.fn((listener: LogListener) => {
      logListeners.add(listener)
      return { remove: () => logListeners.delete(listener) }
    }),
    emitLog: (message: LogMessage) => {
      for (const listener of logListeners) listener(message)
    },
  }
}

const methods = () => ({
  configure: vi.fn((_projectId: string, _options: object): string | null => null),
  track: vi.fn((_kind: string, _properties: object | null, _immediate: boolean, _timestamp: number | null) => true),
  identify: vi.fn((_externalId: string, _traits: string | null) => true),
  screen: vi.fn((_name: string) => true),
  reset: vi.fn(() => true),
  rotateSession: vi.fn(() => true),
  flush: vi.fn(() => true),
  destroy: vi.fn(() => true),
  optInTracking: vi.fn(() => true),
  optOutTracking: vi.fn(() => true),
  getTrackingConsent: vi.fn((): string | null => 'granted'),
  isTrackingEnabled: vi.fn(() => true),
  isConsentPending: vi.fn(() => false),
  whenConsentReady: vi.fn((): Promise<void> => Promise.resolve()),
})

export type FakeNative = ReturnType<typeof fakeNative>
