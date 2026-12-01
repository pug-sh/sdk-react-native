#import <PugReactNativeSpec/PugReactNativeSpec.h>
#import <React/RCTInvalidating.h>

// The Turbo Module, in Objective-C++ because React Native cannot load one written in Swift alone. It
// forwards each call to PugBridge (ios/PugBridge), which calls the vendored sdk-ios. The spec base class
// carries the onLog event.
@interface PugReactNative : NativePugReactNativeSpecBase <NativePugReactNativeSpec, RCTInvalidating>

@end
