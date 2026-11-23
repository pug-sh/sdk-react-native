import Foundation
import Pug
import Testing

@testable import PugBridge

// Inputs as React Native hands them over: each property a [tag, value] pair, numbers and booleans as
// NSNumber.
@Suite struct BridgeValuesTests {
  @Test func decodesEachTagToTheTypeTheSDKMaps() {
    let input: [String: Any] = [
      "s": ["s", "a"],
      "b": ["b", NSNumber(value: true)],
      "i": ["i", NSNumber(value: 42.0)],
      "d": ["d", NSNumber(value: 1.5)],
      "t": ["t", NSNumber(value: 1_732_300_000_000.0)],
    ]
    let out = BridgeValues.properties(input)
    #expect(out["s"] as? String == "a")
    #expect(out["b"] as? Bool == true)
    #expect(out["i"] as? Int64 == 42)
    #expect(out["d"] as? Double == 1.5)
    #expect(out["t"] as? Date == Date(timeIntervalSince1970: 1_732_300_000))
    #expect(out.count == 5)
  }

  @Test func keepsEveryDigitOfAnIntegerBeyondADouble() {
    let out = BridgeValues.properties([
      "max": ["I", "9223372036854775807"], "big": ["I", "9223372036854775808"], "neg": ["I", "-5"],
    ])
    #expect(out["max"] as? Int64 == Int64.max)
    #expect(out["big"] as? String == "9223372036854775808")
    #expect(out["neg"] as? Int64 == -5)
  }

  @Test func keepsAFractionalNumberTaggedAsAnIntegerAsADecimal() {
    #expect(BridgeValues.properties(["f": ["i", NSNumber(value: 1.5)]])["f"] as? Double == 1.5)
  }

  @Test func skipsMalformedEntries() {
    let out = BridgeValues.properties([
      "a": "x",
      "b": ["z", NSNumber(value: 1)],
      "c": ["i"],
      "d": NSNull(),
      "e": ["I", "12a"],
      "f": ["t", NSNumber(value: Double.nan)],
      "g": ["s", NSNumber(value: 1)],
    ])
    #expect(out.isEmpty)
  }
}
