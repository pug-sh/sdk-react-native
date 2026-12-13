package sh.pug.reactnative

import android.util.Log
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import sh.pug.android.Logger
import sh.pug.android.MemoryStorage
import sh.pug.android.Options
import sh.pug.android.Pug
import sh.pug.android.TrackOptions
import sh.pug.android.TrackingConsent
import sh.pug.android.WrapperApi
import sh.pug.reactnative.bridge.BridgeConfig
import sh.pug.reactnative.bridge.BridgeValues
import sh.pug.reactnative.bridge.LogRelay

private const val TAG = "Pug"

// One for the process, like the SDK it logs for. With no module attached, messages go to Logcat as the
// SDK's own logger writes them.
private val relay = LogRelay { level, message, error ->
    when (level) {
        "debug" -> Log.d(TAG, message)
        "error" -> Log.e(TAG, message, error)
        else -> Log.w(TAG, message, error)
    }
}

private object RelayLogger : Logger {
    override fun debug(message: String) = relay.log("debug", message, null)

    override fun warn(message: String, throwable: Throwable?) = relay.log("warn", message, throwable)

    override fun error(message: String, throwable: Throwable?) = relay.log("error", message, throwable)
}

/**
 * The Turbo Module over sh.pug:android. Every method but [whenConsentReady] is synchronous on the JS
 * thread (src/NativePugReactNative.ts says why) and returns at once, since the SDK only maps the
 * arguments and queues the work. Nothing here may throw into the app: these run inside its JS calls.
 */
class PugReactNativeModule(reactContext: ReactApplicationContext) : NativePugReactNativeSpec(reactContext) {
    private val logSink = LogRelay.Sink { level, message, error ->
        val event = Arguments.createMap()
        for ((key, value) in LogRelay.event(level, message, error)) event.putString(key, value)
        emitOnLog(event)
    }

    override fun configure(projectId: String, options: ReadableMap): String? = try {
        val config = BridgeConfig.from(options.toHashMap())
        // Also when the SDK ignores this call as a second one, as after a reload: an earlier call may have
        // made the relay its logger.
        if (config.logger) relay.attach(logSink)
        Pug.init(reactApplicationContext.applicationContext, projectId, config.toOptions())
        null
    } catch (e: IllegalArgumentException) {
        // Pug.init's only throw, for a blank project id, a key that is not public or a bad endpoint: JS
        // rethrows it as init()'s error.
        e.message ?: "Pug could not be configured"
    } catch (t: Throwable) {
        relay.log("error", "init() failed", t)
        null
    }

    override fun track(kind: String, properties: ReadableMap?, immediate: Boolean, timestamp: Double?): Boolean =
        guarded("track") {
            val options =
                if (immediate || timestamp != null) {
                    TrackOptions.Builder().immediate(immediate).timestamp(timestamp?.toLong()).build()
                } else {
                    null
                }
            Pug.track(kind, properties?.let { BridgeValues.properties(it.toHashMap()) }, options)
        }

    // Traits are JSON values already (src/values.ts): the native mapper keeps their nesting.
    override fun identify(externalId: String, traits: String?): Boolean =
        guarded("identify") { Pug.identify(externalId, traits?.let(BridgeValues::traits)) }

    override fun screen(name: String): Boolean = guarded("screen") { Pug.screen(name) }

    override fun reset(): Boolean = guarded("reset") { Pug.reset() }

    override fun rotateSession(): Boolean = guarded("rotateSession") { Pug.rotateSession() }

    override fun flush(): Boolean = guarded("flush") { Pug.flush() }

    override fun destroy(): Boolean = guarded("destroy") { Pug.destroy() }

    override fun optInTracking(): Boolean = guarded("optInTracking") { Pug.optInTracking() }

    override fun optOutTracking(): Boolean = guarded("optOutTracking") { Pug.optOutTracking() }

    override fun getTrackingConsent(): String? = try {
        when (Pug.getTrackingConsent()) {
            TrackingConsent.GRANTED -> "granted"
            TrackingConsent.DENIED -> "denied"
            null -> null
        }
    } catch (t: Throwable) {
        relay.log("error", "getTrackingConsent() failed", t)
        null
    }

    override fun isTrackingEnabled(): Boolean = try {
        Pug.isTrackingEnabled()
    } catch (t: Throwable) {
        relay.log("error", "isTrackingEnabled() failed", t)
        false
    }

    override fun isConsentPending(): Boolean = try {
        Pug.isConsentPending()
    } catch (t: Throwable) {
        relay.log("error", "isConsentPending() failed", t)
        true
    }

    override fun whenConsentReady(promise: Promise) {
        try {
            Pug.whenConsentReady { promise.resolve(null) }
        } catch (t: Throwable) {
            relay.log("error", "whenConsentReady() failed", t)
            promise.reject("pug_when_consent_ready", t)
        }
    }

    override fun invalidate() {
        relay.detach(logSink)
        super.invalidate()
    }

    private inline fun guarded(name: String, block: () -> Unit): Boolean {
        try {
            block()
        } catch (t: Throwable) {
            relay.log("error", "$name() failed", t)
        }
        return true
    }

    companion object {
        const val NAME = NativePugReactNativeSpec.NAME
    }
}

@OptIn(WrapperApi::class)
private fun BridgeConfig.toOptions(): Options {
    val builder = Options.Builder(apiKey)
    endpoint?.let { builder.endpoint(it) }
    debug?.let { builder.debug(it) }
    dryRun?.let { builder.dryRun(it) }
    batchMaxSize?.let { builder.batchMaxSize(it) }
    batchMaxWaitMs?.let { builder.batchMaxWaitMs(it) }
    batchMaxQueueSize?.let { builder.batchMaxQueueSize(it) }
    sessionIdleTimeoutMs?.let { builder.sessionIdleTimeoutMs(it) }
    sessionMaxDurationMs?.let { builder.sessionMaxDurationMs(it) }
    defaultTrackingConsent?.let {
        builder.defaultTrackingConsent(if (it == "denied") TrackingConsent.DENIED else TrackingConsent.GRANTED)
    }
    persistTrackingConsent?.let { builder.persistTrackingConsent(it) }
    autoOpenCloseEvents?.let { builder.autoOpenCloseEvents(it) }
    autoInstallEvents?.let { builder.autoInstallEvents(it) }
    builder.autoScreenViews(autoScreenViews)
    if (memoryStorage) builder.storage(MemoryStorage())
    if (logger) builder.logger(RelayLogger)
    if (wrapperName != null && wrapperVersion != null) builder.wrapper(name = wrapperName, version = wrapperVersion)
    return builder.build()
}
