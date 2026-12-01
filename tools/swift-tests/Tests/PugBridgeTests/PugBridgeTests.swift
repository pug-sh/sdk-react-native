import Foundation
import Testing

@testable import PugBridge

// Failure paths only: a configuration the SDK accepts would start it on the test host. Serialized, since
// they share LogRelay.shared.
@Suite(.serialized) struct PugBridgeTests {
  private let owner = NSObject()

  @Test func returnsTheSDKsConfigurationError() {
    let error = PugBridge.configure(
      "p", options: ["apiKey": "prv_x", "autoScreenViews": NSNumber(value: false), "memoryStorage": NSNumber(value: false)],
      logOwner: owner, logSink: { _, _, _ in })
    #expect(error == "Pug.initialize() needs a public API key (pub_…), not a private key or the project id")
  }

  @Test func returnsTheBridgesOwnConfigurationError() {
    let error = PugBridge.configure(
      "p",
      options: [
        "apiKey": "pub_x", "endpoint": "", "autoScreenViews": NSNumber(value: false),
        "memoryStorage": NSNumber(value: false),
      ],
      logOwner: owner, logSink: { _, _, _ in })
    #expect(error == "The Pug endpoint must be an http(s) URL, not \"\"")
  }

  @Test func relaysSdkIosMessagesToTheSinkUntilItsOwnerDetaches() {
    let lines = Lines()
    _ = PugBridge.configure(
      "p",
      options: [
        "apiKey": "prv_x", "autoScreenViews": NSNumber(value: false), "memoryStorage": NSNumber(value: false),
        "logger": NSNumber(value: true),
      ],
      logOwner: owner, logSink: lines.sink())
    LogRelay.shared.warning("w", error: nil)
    PugBridge.detachLogSink(owner)
    LogRelay.shared.warning("after", error: nil)
    #expect(lines.all.contains("warn w nil"))
    #expect(!lines.all.contains("warn after nil"))
  }

  @Test func attachesNoSinkWithoutTheLoggerOption() {
    let lines = Lines()
    _ = PugBridge.configure(
      "p", options: ["apiKey": "prv_x", "autoScreenViews": NSNumber(value: false), "memoryStorage": NSNumber(value: false)],
      logOwner: owner, logSink: lines.sink())
    LogRelay.shared.warning("w", error: nil)
    #expect(lines.all.isEmpty)
  }
}
