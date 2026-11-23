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
    default:
      return nil
    }
  }

  private static func isInteger(_ text: String) -> Bool {
    let digits = text.hasPrefix("-") ? text.utf8.dropFirst() : text.utf8[...]
    return !digits.isEmpty && digits.allSatisfy { (0x30...0x39).contains($0) }
  }
}
