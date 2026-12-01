#import "PugReactNative.h"

// Swift's generated header: quoted when the pod builds as a static library, as a framework otherwise.
#if __has_include("PugReactNative-Swift.h")
#import "PugReactNative-Swift.h"
#else
#import <PugReactNative/PugReactNative-Swift.h>
#endif

@implementation PugReactNative

// Every method but whenConsentReady returns a value, so React Native calls it synchronously and calls
// keep their order (src/NativePugReactNative.ts says why). The booleans returned mean only "forwarded".

- (NSString *_Nullable)configure:(NSString *)projectId options:(NSDictionary *)options
{
  // Weak, so the process-wide relay holding this block never keeps the module alive.
  __weak PugReactNative *weakSelf = self;
  return [PugBridge configure:projectId
                      options:options
                     logOwner:self
                      logSink:^(NSString *level, NSString *message, NSString *_Nullable error) {
                        NSMutableDictionary *value = [@{@"level" : level, @"message" : message} mutableCopy];
                        if (error != nil) {
                          value[@"error"] = error;
                        }
                        [weakSelf emitOnLog:value];
                      }];
}

// Before the React instance goes, and the event emitter with it, which may not be called after.
- (void)invalidate
{
  [PugBridge detachLogSink:self];
}

- (NSNumber *)track:(NSString *)kind
         properties:(NSDictionary *_Nullable)properties
          immediate:(BOOL)immediate
          timestamp:(NSNumber *)timestamp
{
  [PugBridge track:kind properties:properties immediate:immediate timestamp:timestamp];
  return @YES;
}

- (NSNumber *)identify:(NSString *)externalId traits:(NSDictionary *_Nullable)traits
{
  [PugBridge identify:externalId traits:traits];
  return @YES;
}

- (NSNumber *)screen:(NSString *)name
{
  [PugBridge screen:name];
  return @YES;
}

- (NSNumber *)reset
{
  [PugBridge reset];
  return @YES;
}

- (NSNumber *)rotateSession
{
  [PugBridge rotateSession];
  return @YES;
}

- (NSNumber *)flush
{
  [PugBridge flush];
  return @YES;
}

- (NSNumber *)destroy
{
  [PugBridge destroy];
  return @YES;
}

- (NSNumber *)optInTracking
{
  [PugBridge optInTracking];
  return @YES;
}

- (NSNumber *)optOutTracking
{
  [PugBridge optOutTracking];
  return @YES;
}

- (NSString *_Nullable)getTrackingConsent
{
  return [PugBridge trackingConsent];
}

- (NSNumber *)isTrackingEnabled
{
  return @([PugBridge isTrackingEnabled]);
}

- (NSNumber *)isConsentPending
{
  return @([PugBridge isConsentPending]);
}

- (void)whenConsentReady:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [PugBridge whenConsentReady:^{
    resolve(nil);
  }];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativePugReactNativeSpecJSI>(params);
}

+ (NSString *)moduleName
{
  return @"PugReactNative";
}

@end
