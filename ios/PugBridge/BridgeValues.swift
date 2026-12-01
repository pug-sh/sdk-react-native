import Foundation

/// The properties of `track()` as the JS layer sends them (src/values.ts): each a `[tag, value]` pair,
/// because the bridge turns every number into a double and a Date into an empty dictionary. Values
/// arrive as React Native hands them over: `NSNumber` for numbers and booleans, `NSString`.
enum BridgeValues {
  /// Host values for `Pug.track`, typed as sdk-ios maps them; a malformed entry is skipped.
  static func properties(_ tagged: [String: Any]) -> [String: Any] {
    var decoded: [String: Any] = [:]
    for (key, entry) in tagged {
      guard let pair = entry as? [Any], pair.count == 2, let tag = pair[0] as? String else { continue }
      if let value = decode(tag, pair[1]) { decoded[key] = value }
    }
    return decoded
  }

  /// The traits of `identify()`, which the JS layer sends as JSON text because React Native drops a null
  /// nested in a dictionary it hands to iOS. Every number becomes a double, as React Native hands one over,
  /// so sdk-ios maps the traits as before. Nil for text that is not a JSON object.
  static func traits(_ json: String) -> [String: Any]? {
    guard let object = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any] else {
      return nil
    }
    return object.mapValues(bridged)
  }

  private static func bridged(_ value: Any) -> Any {
    switch value {
    case let number as NSNumber where ObjectIdentifier(type(of: number)) != booleanNumberType:
      return NSNumber(value: number.doubleValue)
    case let array as [Any]:
      return array.map(bridged)
    case let object as [String: Any]:
      return object.mapValues(bridged)
    default:
      return value
    }
  }

  private static let booleanNumberType = ObjectIdentifier(type(of: NSNumber(value: true)))

  private static func decode(_ tag: String, _ value: Any) -> Any? {
    switch tag {
    case "s":
      return value as? String
    case "b":
      return (value as? NSNumber)?.boolValue
    case "i":
      guard let number = (value as? NSNumber)?.doubleValue else { return nil }
      return Int64(exactly: number) ?? number
    case "I":
      // Beyond 64 bits sdk-ios sends an integer as the string of its digits, so the digits go as they are.
      guard let digits = value as? String, isInteger(digits) else { return nil }
      return Int64(digits) ?? digits
    case "d":
      return (value as? NSNumber)?.doubleValue
    case "t":
      guard let millis = (value as? NSNumber)?.doubleValue, millis.isFinite else { return nil }
      return Date(timeIntervalSince1970: millis / 1000)
    case "D":
      guard let parts = value as? [Any], parts.count == 2,
        let seconds = (parts[0] as? NSNumber)?.doubleValue, !seconds.isNaN,
        let nanos = (parts[1] as? NSNumber).flatMap({ Int64(exactly: $0.doubleValue) }),
        nanos.magnitude < 1_000_000_000
      else { return nil }
      return duration(seconds: seconds.rounded(.towardZero), nanos: nanos)
    default:
      return nil
    }
  }

  private static func duration(seconds: Double, nanos: Int64) -> Any {
    if #available(iOS 16, macOS 13, tvOS 16, watchOS 9, *) {
      // Saturated rather than trapping, so a duration too long for Int64 seconds still reaches sdk-ios as
      // one beyond its ±10,000 years, which it reports.
      let whole: Int64 = seconds >= 0x1p63 ? .max : seconds < -0x1p63 ? .min : Int64(seconds)
      return Duration(secondsComponent: whole, attosecondsComponent: nanos * 1_000_000_000)
    }
    return fallbackSeconds(seconds, nanos: nanos)
  }

  // iOS 15 has no Duration, so there a duration goes as the number of seconds the server stores one as: a
  // double, which sdk-ios sends as it is, unchecked against the ±10,000 years.
  static func fallbackSeconds(_ seconds: Double, nanos: Int64) -> Double {
    seconds + Double(nanos) / 1e9
  }

  private static func isInteger(_ text: String) -> Bool {
    let digits = text.hasPrefix("-") ? text.utf8.dropFirst() : text.utf8[...]
    return !digits.isEmpty && digits.allSatisfy { (0x30...0x39).contains($0) }
  }
}
