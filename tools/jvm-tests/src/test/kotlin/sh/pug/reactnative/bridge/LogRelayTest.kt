package sh.pug.reactnative.bridge

import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class LogRelayTest {
    private val fallback = mutableListOf<String>()
    private val relay = LogRelay { level, message, error -> fallback += "$level $message ${error?.message}" }

    private fun sink(into: MutableList<String>) = LogRelay.Sink { level, message, error ->
        into += "$level $message ${error?.message}"
    }

    @Test
    fun `logs to the fallback until a module attaches`() {
        relay.log("warn", "w", IllegalStateException("boom"))
        assertEquals(listOf("warn w boom"), fallback)
    }

    @Test
    fun `sends to the module attached last`() {
        val first = mutableListOf<String>()
        val second = mutableListOf<String>()
        relay.attach(sink(first))
        relay.attach(sink(second))
        relay.log("debug", "d", null)
        relay.log("warn", "w", IllegalStateException("boom"))
        assertEquals(emptyList(), first)
        assertEquals(listOf("debug d null", "warn w boom"), second)
        assertEquals(emptyList(), fallback)
    }

    @Test
    fun `gives JavaScript an error's stack trace but a warning's description`() {
        val failure = IllegalStateException("boom")
        assertEquals(mapOf("level" to "debug", "message" to "d"), LogRelay.event("debug", "d", null))
        assertEquals(
            mapOf("level" to "warn", "message" to "w", "error" to "java.lang.IllegalStateException: boom"),
            LogRelay.event("warn", "w", failure),
        )
        val error = LogRelay.event("error", "e", failure).getValue("error")
        assertTrue(error.startsWith("java.lang.IllegalStateException: boom\n") && "\tat " in error, error)
    }

    @Test
    fun `falls back once the module detaches, but not for an older one detaching`() {
        val older = sink(mutableListOf())
        val current = mutableListOf<String>()
        val currentSink = sink(current)
        relay.attach(older)
        relay.attach(currentSink)
        relay.detach(older)
        relay.log("warn", "kept", null)
        relay.detach(currentSink)
        relay.log("error", "after", null)
        assertEquals(listOf("warn kept null"), current)
        assertEquals(listOf("error after null"), fallback)
    }

    @Test
    fun `falls back for each message a module fails to take, reporting the first once per module`() {
        val failing = LogRelay.Sink { _, _, _ -> throw IllegalStateException("no React instance") }
        relay.attach(failing)
        relay.log("error", "e", null)
        relay.log("warn", "w", null)
        relay.attach(failing)
        relay.log("debug", "d", null)
        val reports = fallback.filter { "JavaScript logger" in it }
        assertEquals(2, reports.size)
        assertTrue(reports.all { it.startsWith("warn ") && it.endsWith(" no React instance") })
        assertEquals(listOf("error e null", "warn w null", "debug d null"), fallback - reports.toSet())
    }

    @Test
    fun `detaches a module only once no message is on its way to it`() {
        val entered = CountDownLatch(1)
        val release = CountDownLatch(1)
        val slow = LogRelay.Sink { _, _, _ ->
            entered.countDown()
            release.await()
        }
        relay.attach(slow)
        val logging = thread { relay.log("warn", "slow", null) }
        assertTrue(entered.await(5, TimeUnit.SECONDS))
        val detached = CountDownLatch(1)
        val detaching = thread {
            relay.detach(slow)
            detached.countDown()
        }
        assertFalse(detached.await(100, TimeUnit.MILLISECONDS))
        release.countDown()
        assertTrue(detached.await(5, TimeUnit.SECONDS))
        logging.join()
        detaching.join()
        relay.log("warn", "after", null)
        assertEquals(listOf("warn after null"), fallback)
    }
}
