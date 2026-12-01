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

  @Test func decodesADurationFromItsWholeSecondsAndNanoseconds() {
    let out = BridgeValues.properties([
      "d": ["D", [NSNumber(value: 1.0), NSNumber(value: 500_000_000.0)]],
      "n": ["D", [NSNumber(value: -1.0), NSNumber(value: -500_000_000.0)]],
      "z": ["D", [NSNumber(value: 0.0), NSNumber(value: 1.0)]],
    ])
    #expect(out["d"] as? Duration == .milliseconds(1500))
    #expect(out["n"] as? Duration == .milliseconds(-1500))
    #expect(out["z"] as? Duration == .nanoseconds(1))
  }

  @Test func saturatesADurationTooLongForItsSecondsForSdkIosToReport() {
    let out = BridgeValues.properties([
      "far": ["D", [NSNumber(value: 1e20), NSNumber(value: 0.0)]],
      "back": ["D", [NSNumber(value: -1e20), NSNumber(value: 0.0)]],
    ])
    #expect(out["far"] as? Duration == Duration(secondsComponent: .max, attosecondsComponent: 0))
    #expect(out["back"] as? Duration == Duration(secondsComponent: .min, attosecondsComponent: 0))
  }

  @Test func sendsADurationAsItsSecondsWhereThereIsNoDuration() {
    #expect(BridgeValues.fallbackSeconds(1, nanos: 500_000_000) == 1.5)
    #expect(BridgeValues.fallbackSeconds(-1, nanos: -500_000_000) == -1.5)
    #expect(BridgeValues.fallbackSeconds(0, nanos: 1) == 1e-9)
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
      "h": ["D", NSNumber(value: 1)],
      "j": ["D", [NSNumber(value: 1)]],
      "k": ["D", [NSNumber(value: Double.nan), NSNumber(value: 0)]],
      "m": ["D", [NSNumber(value: 1), "x"]],
      "o": ["D", [NSNumber(value: 1), NSNumber(value: 1e9)]],
      "p": ["D", [NSNumber(value: 1), NSNumber(value: 0.5)]],
    ])
    #expect(out.isEmpty)
  }

  @Test func readsTraitsFromJSONTextKeepingNestedNullsAndEveryNumberADouble() throws {
    let json = #"{"plan":"pro","age":42,"ok":true,"nested":{"tags":["a",null],"deep":{"x":null,"n":1.5}}}"#
    let traits = try #require(BridgeValues.traits(json))
    #expect(traits["plan"] as? String == "pro")
    let age = try #require(traits["age"] as? NSNumber)
    #expect(String(cString: age.objCType) == "d")
    #expect(age.doubleValue == 42)
    let ok = try #require(traits["ok"] as? NSNumber)
    #expect(ObjectIdentifier(type(of: ok)) == ObjectIdentifier(type(of: NSNumber(value: true))))
    let nested = try #require(traits["nested"] as? [String: Any])
    let tags = try #require(nested["tags"] as? [Any])
    #expect(tags.count == 2 && tags[1] is NSNull)
    let deep = try #require(nested["deep"] as? [String: Any])
    #expect(deep["x"] is NSNull)
    #expect((deep["n"] as? NSNumber)?.doubleValue == 1.5)
  }

  @Test func readsNoTraitsFromTextThatIsNotAJSONObject() {
    #expect(BridgeValues.traits("[1]") == nil)
    #expect(BridgeValues.traits("{") == nil)
  }
}
