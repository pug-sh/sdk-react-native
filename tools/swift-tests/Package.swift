// swift-tools-version: 6.0

// The iOS glue's Swift (ios/PugBridge) tested against the vendored sdk-ios (ios/Vendor/Pug), built for
// macOS: Sources/ holds symlinks to both, since SwiftPM refuses a target path outside the package but
// follows a symlinked directory. In the pod they are one module; here they are two, which keeps the
// bridge to sdk-ios's public API.

import PackageDescription

let swiftSettings: [SwiftSetting] = [.enableUpcomingFeature("ExistentialAny")]

let package = Package(
  name: "PugReactNativeSwiftTests",
  platforms: [.macOS(.v14)],
  targets: [
    // As in sdk-ios's own Package.swift.
    .target(
      name: "Pug",
      exclude: ["LICENSE"],
      resources: [.copy("PrivacyInfo.xcprivacy")],
      swiftSettings: swiftSettings
    ),
    .target(name: "PugBridge", dependencies: ["Pug"], swiftSettings: swiftSettings),
    .testTarget(name: "PugBridgeTests", dependencies: ["PugBridge", "Pug"], swiftSettings: swiftSettings),
  ],
  swiftLanguageModes: [.v6]
)
