package sh.pug.reactnative.bridge

// Imports nothing from Android or React Native, so tools/jvm-tests compiles this package on a plain JVM.

/**
 * `init()`'s options as the JS layer sends them (src/options.ts), read from `ReadableMap.toHashMap()`.
 * Null means unset, so the native SDK's default applies; ranges are its to check.
 */
internal data class BridgeConfig(
    val apiKey: String,
    val endpoint: String?,
    val debug: Boolean?,
    val dryRun: Boolean?,
    val batchMaxSize: Int?,
    val batchMaxWaitMs: Long?,
    val batchMaxQueueSize: Int?,
    val sessionIdleTimeoutMs: Long?,
    val sessionMaxDurationMs: Long?,
    val defaultTrackingConsent: String?,
    val persistTrackingConsent: Boolean?,
    val autoOpenCloseEvents: Boolean?,
    val autoInstallEvents: Boolean?,
    val autoScreenViews: Boolean,
    val memoryStorage: Boolean,
    val logger: Boolean,
    val wrapperName: String?,
    val wrapperVersion: String?,
) {
    companion object {
        fun from(map: Map<String, Any?>): BridgeConfig = BridgeConfig(
            apiKey = map["apiKey"] as? String ?: "",
            endpoint = map["endpoint"] as? String,
            debug = map["debug"] as? Boolean,
            dryRun = map["dryRun"] as? Boolean,
            batchMaxSize = map.number("batchMaxSize")?.toInt(),
            batchMaxWaitMs = map.number("batchMaxWaitMs")?.toLong(),
            batchMaxQueueSize = map.number("batchMaxQueueSize")?.toInt(),
            sessionIdleTimeoutMs = map.number("sessionIdleTimeoutMs")?.toLong(),
            sessionMaxDurationMs = map.number("sessionMaxDurationMs")?.toLong(),
            defaultTrackingConsent = map["defaultTrackingConsent"] as? String,
            persistTrackingConsent = map["persistTrackingConsent"] as? Boolean,
            autoOpenCloseEvents = map["autoOpenCloseEvents"] as? Boolean,
            autoInstallEvents = map["autoInstallEvents"] as? Boolean,
            autoScreenViews = map["autoScreenViews"] as? Boolean ?: false,
            memoryStorage = map["memoryStorage"] as? Boolean ?: false,
            logger = map["logger"] as? Boolean ?: false,
            wrapperName = map["wrapperName"] as? String,
            wrapperVersion = map["wrapperVersion"] as? String,
        )

        // Kotlin's toInt() and toLong() saturate, so a number beyond the type reaches the native SDK as
        // its largest value, which it caps or replaces with the default, logging why.
        private fun Map<String, Any?>.number(key: String): Double? =
            (this[key] as? Number)?.toDouble()?.takeUnless { it.isNaN() }
    }
}
