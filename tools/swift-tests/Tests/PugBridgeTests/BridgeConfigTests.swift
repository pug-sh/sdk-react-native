import Foundation
@_spi(Wrapper) import Pug
import Testing

@testable import PugBridge

@Suite struct BridgeConfigTests {
  @Test func leavesUnsetOptionsAtTheSDKDefaults() throws {
    let options = try BridgeConfig.options(from: [
      "apiKey": "pub_x", "autoScreenViews": NSNumber(value: false), "memoryStorage": NSNumber(value: false),
    ])
    let defaults = Pug.Options(apiKey: "pub_x")
    #expect(options.apiKey == "pub_x")
    #expect(options.endpoint == defaults.endpoint)
    #expect(options.debug == defaults.debug)
    #expect(options.dryRun == defaults.dryRun)
    #expect(options.batchMaxSize == defaults.batchMaxSize)
    #expect(options.batchMaxWait == defaults.batchMaxWait)
    #expect(options.batchMaxQueueSize == defaults.batchMaxQueueSize)
    #expect(options.sessionIdleTimeout == defaults.sessionIdleTimeout)
    #expect(options.sessionMaxDuration == defaults.sessionMaxDuration)
    #expect(options.defaultTrackingConsent == defaults.defaultTrackingConsent)
    #expect(options.persistTrackingConsent == defaults.persistTrackingConsent)
    #expect(options.autoOpenCloseEvents == defaults.autoOpenCloseEvents)
    #expect(options.autoInstallEvents == defaults.autoInstallEvents)
    #expect(options.storage == nil)
    #expect(options.autoScreenViews == false)
    #expect(options.logger == nil)
    #expect(options.wrapper == nil)
  }

  @Test func readsEveryOptionAndConvertsMillisecondsToSeconds() throws {
    let options = try BridgeConfig.options(from: [
      "apiKey": "pub_x",
      "endpoint": "https://e.example",
      "debug": NSNumber(value: true),
      "dryRun": NSNumber(value: true),
      "batchMaxSize": NSNumber(value: 20.0),
      "batchMaxWaitMs": NSNumber(value: 10_000.0),
      "batchMaxQueueSize": NSNumber(value: 500.0),
      "sessionIdleTimeoutMs": NSNumber(value: 60_000.0),
      "sessionMaxDurationMs": NSNumber(value: 3_600_000.0),
      "defaultTrackingConsent": "denied",
      "persistTrackingConsent": NSNumber(value: false),
      "autoOpenCloseEvents": NSNumber(value: false),
      "autoInstallEvents": NSNumber(value: false),
      "autoScreenViews": NSNumber(value: true),
      "memoryStorage": NSNumber(value: true),
      "logger": NSNumber(value: true),
      "wrapperName": "sdk-react-native",
      "wrapperVersion": "1.2.3",
    ])
    #expect(options.endpoint == URL(string: "https://e.example"))
    #expect(options.debug == true)
    #expect(options.dryRun == true)
    #expect(options.batchMaxSize == 20)
    #expect(options.batchMaxWait == 10)
    #expect(options.batchMaxQueueSize == 500)
    #expect(options.sessionIdleTimeout == 60)
    #expect(options.sessionMaxDuration == 3600)
    #expect(options.defaultTrackingConsent == .denied)
    #expect(options.persistTrackingConsent == false)
    #expect(options.autoOpenCloseEvents == false)
    #expect(options.autoInstallEvents == false)
    #expect(options.autoScreenViews == true)
    #expect(options.storage is Pug.MemoryStorage)
    #expect((options.logger as? LogRelay) === LogRelay.shared)
    #expect(options.wrapper?.name == "sdk-react-native")
    #expect(options.wrapper?.version == "1.2.3")
  }

  @Test func refusesAnEndpointThatIsNotAURL() {
    #expect(throws: BridgeConfigError(message: "The Pug endpoint must be an http(s) URL, not \"\"")) {
      try BridgeConfig.options(from: [
        "apiKey": "pub_x", "endpoint": "", "autoScreenViews": NSNumber(value: false),
        "memoryStorage": NSNumber(value: false),
      ])
    }
  }
}
