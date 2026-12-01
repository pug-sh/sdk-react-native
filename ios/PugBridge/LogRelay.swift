import Foundation

#if canImport(os)
  import os
#endif

#if canImport(Pug)
  // A separate module in tools/swift-tests; in the pod, the vendored sources are this same module.
  import Pug
#endif

/// Where sdk-ios's messages go: to the module that asked for them last, else to the system log. sdk-ios
/// keeps the logger it starts with, which outlives a React instance: a reload makes a new module while
/// sdk-ios runs on.
final class LogRelay: Pug.Logger, @unchecked Sendable {
  typealias Sink = @Sendable (_ level: String, _ message: String, _ error: String?) -> Void

  static let shared = LogRelay(fallback: systemLog)

  private let fallback: Sink
  // Guards owner and sink.
  private let lock = NSLock()
  private var owner: ObjectIdentifier?
  private var sink: Sink?

  init(fallback: @escaping Sink) {
    self.fallback = fallback
  }

  func attach(_ owner: AnyObject, _ sink: @escaping Sink) {
    lock.lock()
    defer { lock.unlock() }
    self.owner = ObjectIdentifier(owner)
    self.sink = sink
  }

  func detach(_ owner: AnyObject) {
    lock.lock()
    defer { lock.unlock() }
    guard self.owner == ObjectIdentifier(owner) else { return }
    self.owner = nil
    sink = nil
  }

  func debug(_ message: String) {
    relay("debug", message, nil)
  }

  func warning(_ message: String, error: (any Error)?) {
    relay("warn", message, error)
  }

  func error(_ message: String, error: (any Error)?) {
    relay("error", message, error)
  }

  // Delivered under the lock detach() takes, so a module's invalidate() returns only once no message is
  // on its way to the emitter, which goes away with the React instance.
  private func relay(_ level: String, _ message: String, _ error: (any Error)?) {
    let description = error.map { String(describing: $0) }
    lock.lock()
    guard let sink else {
      lock.unlock()
      fallback(level, message, description)
      return
    }
    sink(level, message, description)
    lock.unlock()
  }
}

/// As sdk-ios's own logger writes: the unified log, subsystem `sh.pug` and category `Pug`, or stderr where
/// there is none.
private let systemLog: LogRelay.Sink = { level, message, error in
  let line = error.map { "\(message): \($0)" } ?? message
  #if canImport(os)
    let log = os.Logger(subsystem: "sh.pug", category: "Pug")
    switch level {
    case "debug": log.debug("\(line, privacy: .public)")
    case "error": log.error("\(line, privacy: .public)")
    default: log.warning("\(line, privacy: .public)")
    }
  #else
    try? FileHandle.standardError.write(contentsOf: Data("Pug \(level): \(line)\n".utf8))
  #endif
}
