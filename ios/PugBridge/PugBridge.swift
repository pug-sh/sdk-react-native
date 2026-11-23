import Foundation

#if canImport(Pug)
  // A separate module in tools/swift-tests; in the pod, the vendored sources are this same module.
  import Pug
#endif

/// What the ObjC++ Turbo Module (ios/PugReactNative) calls, since a Turbo Module cannot be written in
/// Swift alone. Each method returns at once: sdk-ios maps the arguments and queues the work, and its
/// calls can be made from any thread, the JS thread included.
@objc(PugBridge)
public final class PugBridge: NSObject {
  /// Starts sdk-ios; nil, or the configuration error `init()` throws in JS.
  @objc public static func configure(_ projectId: String, options: [String: Any]) -> String? {
    do {
      try Pug.initialize(projectId: projectId, options: try BridgeConfig.options(from: options))
      return nil
    } catch let error as BridgeConfigError {
      return error.message
    } catch let error as Pug.ConfigurationError {
      return error.message
    } catch {
      return String(describing: error)
    }
  }

  @objc public static func track(_ kind: String, properties: [String: Any]?, immediate: Bool, timestamp: NSNumber?) {
    let date = timestamp.map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }
    let options = immediate || date != nil ? Pug.TrackOptions(immediate: immediate, timestamp: date) : nil
    Pug.track(kind, properties: properties.map(BridgeValues.properties), options: options)
  }

  /// Traits are JSON values already (src/values.ts): sdk-ios keeps their nesting.
  @objc public static func identify(_ externalId: String, traits: [String: Any]?) {
    Pug.identify(externalId, traits: traits)
  }

  @objc public static func screen(_ name: String) {
    Pug.screen(name)
  }

  @objc public static func reset() {
    Pug.reset()
  }

  @objc public static func rotateSession() {
    Pug.rotateSession()
  }

  @objc public static func flush() {
    Pug.flush()
  }

  @objc public static func destroy() {
    Pug.destroy()
  }

  @objc public static func optInTracking() {
    Pug.optInTracking()
  }

  @objc public static func optOutTracking() {
    Pug.optOutTracking()
  }

  @objc public static func trackingConsent() -> String? {
    switch Pug.trackingConsent {
    case .granted: "granted"
    case .denied: "denied"
    case nil: nil
    }
  }

  @objc public static func isTrackingEnabled() -> Bool {
    Pug.isTrackingEnabled
  }

  @objc public static func isConsentPending() -> Bool {
    Pug.isConsentPending
  }

  @objc public static func whenConsentReady(_ callback: @escaping @Sendable () -> Void) {
    Pug.whenConsentReady { callback() }
  }
}
