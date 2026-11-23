require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "PugReactNative"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  s.platforms    = { :ios => min_ios_version_supported }
  s.source       = { :git => "https://github.com/pug-sh/sdk-react-native.git", :tag => "v#{s.version}" }

  # sdk-ios ships through Swift Package Manager only, so its sources are vendored at a release tag
  # (ios/Vendor/Pug, see `make vendor-ios`) and compile into this pod, in sdk-ios's Swift 6 mode.
  s.source_files = [
    "ios/PugReactNative/**/*.{h,mm}",
    "ios/PugBridge/**/*.swift",
    "ios/Vendor/Pug/**/*.swift",
  ]
  s.private_header_files = "ios/PugReactNative/**/*.h"
  # sdk-ios's privacy manifest, which React Native collects into the app's privacy report.
  s.resource_bundles = { "PugReactNativePrivacy" => ["ios/Vendor/Pug/PrivacyInfo.xcprivacy"] }
  s.swift_versions = ["6.0"]
  s.pod_target_xcconfig = { "DEFINES_MODULE" => "YES" }

  install_modules_dependencies(s)
end
