import Foundation
import Testing

@testable import PugBridge

private struct Failure: Error, CustomStringConvertible {
  var description: String { "boom" }
}

final class Lines: @unchecked Sendable {
  private let lock = NSLock()
  private var lines: [String] = []

  var all: [String] {
    lock.lock()
    defer { lock.unlock() }
    return lines
  }

  func sink() -> LogRelay.Sink {
    { level, message, error in self.append("\(level) \(message) \(error ?? "nil")") }
  }

  private func append(_ line: String) {
    lock.lock()
    defer { lock.unlock() }
    lines.append(line)
  }
}

final class Owner: Sendable {}

@Suite struct LogRelayTests {
  private let fallback = Lines()

  @Test func logsToTheFallbackUntilAModuleAttaches() {
    let relay = LogRelay(fallback: fallback.sink())
    relay.warning("w", error: Failure())
    #expect(fallback.all == ["warn w boom"])
  }

  @Test func sendsToTheModuleAttachedLast() {
    let relay = LogRelay(fallback: fallback.sink())
    let first = Lines()
    let second = Lines()
    relay.attach(NSObject(), first.sink())
    relay.attach(NSObject(), second.sink())
    relay.debug("d")
    relay.warning("w", error: Failure())
    #expect(first.all.isEmpty)
    #expect(second.all == ["debug d nil", "warn w boom"])
    #expect(fallback.all.isEmpty)
  }

  @Test func fallsBackOnceTheModuleDetachesButNotForAnOlderOne() {
    let relay = LogRelay(fallback: fallback.sink())
    let older = NSObject()
    let current = NSObject()
    let lines = Lines()
    relay.attach(older, Lines().sink())
    relay.attach(current, lines.sink())
    relay.detach(older)
    relay.warning("kept", error: nil)
    relay.detach(current)
    relay.error("after", error: nil)
    #expect(lines.all == ["warn kept nil"])
    #expect(fallback.all == ["error after nil"])
  }

  @Test func detachesAModuleOnlyOnceNoMessageIsOnItsWayToIt() {
    let relay = LogRelay(fallback: fallback.sink())
    let owner = Owner()
    let entered = DispatchSemaphore(value: 0)
    let release = DispatchSemaphore(value: 0)
    relay.attach(owner) { _, _, _ in
      entered.signal()
      release.wait()
    }
    let logged = DispatchSemaphore(value: 0)
    DispatchQueue.global().async {
      relay.warning("slow", error: nil)
      logged.signal()
    }
    #expect(entered.wait(timeout: .now() + 5) == .success)
    let detached = DispatchSemaphore(value: 0)
    DispatchQueue.global().async {
      relay.detach(owner)
      detached.signal()
    }
    #expect(detached.wait(timeout: .now() + 0.1) == .timedOut)
    release.signal()
    #expect(detached.wait(timeout: .now() + 5) == .success)
    #expect(logged.wait(timeout: .now() + 5) == .success)
    relay.warning("after", error: nil)
    #expect(fallback.all == ["warn after nil"])
  }
}
