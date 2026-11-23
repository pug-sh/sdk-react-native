#import <PugReactNativeSpec/PugReactNativeSpec.h>

// The Turbo Module, in Objective-C++ because React Native cannot load one written in Swift alone. It
// forwards each call to PugBridge (ios/PugBridge), which calls the vendored sdk-ios.
@interface PugReactNative : NSObject <NativePugReactNativeSpec>

@end
