import type { CodegenTypes, TurboModule } from 'react-native'
import { TurboModuleRegistry } from 'react-native'

// A native SDK's message, sent once configure() was asked for them: error describes what failed, when
// something did.
type LogMessage = {
  level: 'debug' | 'warn' | 'error'
  message: string
  error?: string
}

// Every method but whenConsentReady returns a value, which makes React Native call it synchronously on
// the JS thread: calls reach the native SDK in the order JS made them. A void method would run later on
// another thread, so destroy() then init() could land reversed, or a getter read consent before an
// opt-in landed. The native calls only map their arguments and enqueue, so waiting for them is cheap.
// The app's codegen parses this file: keep to types it knows (Object is a ReadableMap / NSDictionary).
// identify's traits are JSON text: on iOS, React Native drops a null nested in an Object.
export interface Spec extends TurboModule {
  configure(projectId: string, options: Object): string | null
  track(kind: string, properties: Object | null, immediate: boolean, timestamp: number | null): boolean
  identify(externalId: string, traits: string | null): boolean
  screen(name: string): boolean
  reset(): boolean
  rotateSession(): boolean
  flush(): boolean
  destroy(): boolean
  optInTracking(): boolean
  optOutTracking(): boolean
  getTrackingConsent(): string | null
  isTrackingEnabled(): boolean
  isConsentPending(): boolean
  whenConsentReady(): Promise<void>
  readonly onLog: CodegenTypes.EventEmitter<LogMessage>
}

// react-native-web has no TurboModuleRegistry, and calling it there would throw as the app loads. The guard
// is a conditional because codegen needs the call written out: it rejects `TurboModuleRegistry?.get`.
export default TurboModuleRegistry == null ? null : TurboModuleRegistry.get<Spec>('PugReactNative')
