import Foundation

#if canImport(Pug)
  // A separate module in tools/swift-tests; in the pod, the vendored sources are this same module.
  @_spi(Wrapper) import Pug
#endif

struct BridgeConfigError: Error, Equatable {
  let message: String
}

/// `init()`'s options as the JS layer sends them (src/options.ts): Android's names, in milliseconds.
/// Only the options present are set, so sdk-ios's defaults stay the only ones; ranges are its to check.
enum BridgeConfig {
  static func options(from map: [String: Any]) throws(BridgeConfigError) -> Pug.Options {
    var options = Pug.Options(apiKey: map["apiKey"] as? String ?? "")
    if let endpoint = map["endpoint"] as? String {
      guard let url = URL(string: endpoint) else {
        throw BridgeConfigError(message: "The Pug endpoint must be an http(s) URL, not \"\(endpoint)\"")
      }
      options.endpoint = url
    }
    if let value = bool(map, "debug") { options.debug = value }
    if let value = bool(map, "dryRun") { options.dryRun = value }
    if let value = int(map, "batchMaxSize") { options.batchMaxSize = value }
    if let value = seconds(map, "batchMaxWaitMs") { options.batchMaxWait = value }
    if let value = int(map, "batchMaxQueueSize") { options.batchMaxQueueSize = value }
    if let value = seconds(map, "sessionIdleTimeoutMs") { options.sessionIdleTimeout = value }
    if let value = seconds(map, "sessionMaxDurationMs") { options.sessionMaxDuration = value }
    if let value = map["defaultTrackingConsent"] as? String {
      options.defaultTrackingConsent = value == "denied" ? .denied : .granted
    }
    if let value = bool(map, "persistTrackingConsent") { options.persistTrackingConsent = value }
    if let value = bool(map, "autoOpenCloseEvents") { options.autoOpenCloseEvents = value }
    if let value = bool(map, "autoInstallEvents") { options.autoInstallEvents = value }
    options.autoScreenViews = bool(map, "autoScreenViews") ?? false
    if bool(map, "memoryStorage") == true { options.storage = Pug.MemoryStorage() }
    if bool(map, "logger") == true { options.logger = LogRelay.shared }
    if let name = map["wrapperName"] as? String, let version = map["wrapperVersion"] as? String {
      options.wrapper = .init(name: name, version: version)
    }
    return options
  }

  private static func bool(_ map: [String: Any], _ key: String) -> Bool? {
    (map[key] as? NSNumber)?.boolValue
  }

  private static func number(_ map: [String: Any], _ key: String) -> Double? {
    guard let value = (map[key] as? NSNumber)?.doubleValue, !value.isNaN else { return nil }
    return value
  }

  // Saturates rather than trapping on a number beyond Int, which sdk-ios then caps or replaces.
  private static func int(_ map: [String: Any], _ key: String) -> Int? {
    guard let value = number(map, key) else { return nil }
    if value >= Double(Int.max) { return Int.max }
    if value <= Double(Int.min) { return Int.min }
    return Int(value)
  }

  private static func seconds(_ map: [String: Any], _ key: String) -> TimeInterval? {
    number(map, key).map { $0 / 1000 }
  }
}
