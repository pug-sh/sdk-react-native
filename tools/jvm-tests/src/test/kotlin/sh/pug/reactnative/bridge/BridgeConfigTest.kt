package sh.pug.reactnative.bridge

import kotlin.test.Test
import kotlin.test.assertEquals

class BridgeConfigTest {
    @Test
    fun `leaves unset options null, for the native defaults`() {
        assertEquals(
            BridgeConfig(
                "pub_x", null, null, null, null, null, null, null, null, null, null, null, null, false, false, false,
                null, null,
            ),
            BridgeConfig.from(mapOf("apiKey" to "pub_x", "autoScreenViews" to false, "memoryStorage" to false)),
        )
    }

    @Test
    fun `reads every option, numbers arriving as doubles`() {
        val config = BridgeConfig.from(
            mapOf(
                "apiKey" to "pub_x",
                "endpoint" to "https://e.example",
                "debug" to true,
                "dryRun" to true,
                "batchMaxSize" to 20.0,
                "batchMaxWaitMs" to 10000.0,
                "batchMaxQueueSize" to 500.0,
                "sessionIdleTimeoutMs" to 60000.0,
                "sessionMaxDurationMs" to 3600000.0,
                "defaultTrackingConsent" to "denied",
                "persistTrackingConsent" to false,
                "autoOpenCloseEvents" to false,
                "autoInstallEvents" to false,
                "autoScreenViews" to true,
                "memoryStorage" to true,
                "logger" to true,
                "wrapperName" to "sdk-react-native",
                "wrapperVersion" to "1.2.3",
            ),
        )
        assertEquals(
            BridgeConfig(
                apiKey = "pub_x",
                endpoint = "https://e.example",
                debug = true,
                dryRun = true,
                batchMaxSize = 20,
                batchMaxWaitMs = 10000L,
                batchMaxQueueSize = 500,
                sessionIdleTimeoutMs = 60000L,
                sessionMaxDurationMs = 3600000L,
                defaultTrackingConsent = "denied",
                persistTrackingConsent = false,
                autoOpenCloseEvents = false,
                autoInstallEvents = false,
                autoScreenViews = true,
                memoryStorage = true,
                logger = true,
                wrapperName = "sdk-react-native",
                wrapperVersion = "1.2.3",
            ),
            config,
        )
    }

    @Test
    fun `saturates a number beyond its type, for the native SDK to cap`() {
        val config = BridgeConfig.from(
            mapOf("batchMaxSize" to 1e12, "batchMaxWaitMs" to 1e30, "autoScreenViews" to true, "memoryStorage" to true),
        )
        assertEquals(Int.MAX_VALUE, config.batchMaxSize)
        assertEquals(Long.MAX_VALUE, config.batchMaxWaitMs)
        assertEquals("", config.apiKey)
    }

    @Test
    fun `ignores a value of the wrong type`() {
        val config = BridgeConfig.from(mapOf("apiKey" to "pub_x", "debug" to "yes", "batchMaxSize" to "20"))
        assertEquals(null, config.debug)
        assertEquals(null, config.batchMaxSize)
        assertEquals(false, config.autoScreenViews)
    }
}
