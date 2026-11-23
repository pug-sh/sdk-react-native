import Foundation
import Testing

@testable import PugBridge

// Failure paths only: a configuration the SDK accepts would start it on the test host.
@Suite struct PugBridgeTests {
  @Test func returnsTheSDKsConfigurationError() {
    let error = PugBridge.configure(
      "p", options: ["apiKey": "prv_x", "autoScreenViews": NSNumber(value: false), "memoryStorage": NSNumber(value: false)])
    #expect(error == "Pug.initialize() needs a public API key (pub_…), not a private key or the project id")
  }

  @Test func returnsTheBridgesOwnConfigurationError() {
    let error = PugBridge.configure(
      "p",
      options: [
        "apiKey": "pub_x", "endpoint": "", "autoScreenViews": NSNumber(value: false),
        "memoryStorage": NSNumber(value: false),
      ])
    #expect(error == "The Pug endpoint must be an http(s) URL, not \"\"")
  }
}
