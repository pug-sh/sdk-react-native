package sh.pug.reactnative.bridge

import java.math.BigInteger
import java.util.Date
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.nanoseconds
import kotlin.time.Duration.Companion.seconds

// Inputs are what ReadableMap.toHashMap() returns for what the JS layer sends: every number a Double,
// each property a two-element list of its tag and value.
class BridgeValuesTest {
    @Test
    fun `decodes each tag to the type the native SDK maps`() {
        val decoded = BridgeValues.properties(
            mapOf(
                "s" to listOf("s", "a"),
                "b" to listOf("b", true),
                "i" to listOf("i", 42.0),
                "d" to listOf("d", 1.5),
                "t" to listOf("t", 1732300000000.0),
            ),
        )
        assertEquals(
            mapOf("s" to "a", "b" to true, "i" to 42L, "d" to 1.5, "t" to Date(1732300000000L)),
            decoded,
        )
    }

    @Test
    fun `keeps every digit of an integer beyond a double`() {
        val decoded = BridgeValues.properties(
            mapOf(
                "big" to listOf("I", "9223372036854775807"),
                "huge" to listOf("I", "9223372036854775808"),
                "neg" to listOf("I", "-5"),
            ),
        )
        assertEquals(
            mapOf("big" to Long.MAX_VALUE, "huge" to BigInteger("9223372036854775808"), "neg" to -5L),
            decoded,
        )
    }

    @Test
    fun `keeps a fractional number tagged as an integer as a decimal`() {
        assertEquals(mapOf("f" to 1.5), BridgeValues.properties(mapOf("f" to listOf("i", 1.5))))
    }

    @Test
    fun `decodes a duration from its whole seconds and nanoseconds`() {
        val decoded = BridgeValues.properties(
            mapOf(
                "d" to listOf("D", listOf(1.0, 500_000_000.0)),
                "n" to listOf("D", listOf(-1.0, -500_000_000.0)),
                "z" to listOf("D", listOf(0.0, 1.0)),
            ),
        )
        assertEquals(mapOf("d" to 1500.milliseconds, "n" to (-1500).milliseconds, "z" to 1.nanoseconds), decoded)
    }

    @Test
    fun `passes a duration beyond the native range on, for the native SDK to report`() {
        val decoded = BridgeValues.properties(
            mapOf(
                "far" to listOf("D", listOf(1e20, 0.0)),
                "back" to listOf("D", listOf(-1e20, 0.0)),
                "past" to listOf("D", listOf(315_576_000_001.0, 0.0)),
            ),
        )
        assertEquals(
            mapOf("far" to Duration.INFINITE, "back" to -Duration.INFINITE, "past" to 315_576_000_001.seconds),
            decoded,
        )
    }

    @Test
    fun `skips malformed entries`() {
        val decoded = BridgeValues.properties(
            mapOf(
                "a" to "x",
                "b" to listOf("z", 1.0),
                "c" to listOf("i"),
                "d" to listOf("i", "x"),
                "e" to null,
                "f" to listOf("I", "12a"),
                "g" to listOf("t", Double.NaN),
                "h" to listOf("D", 1.0),
                "j" to listOf("D", listOf(1.0)),
                "k" to listOf("D", listOf(Double.NaN, 0.0)),
                "m" to listOf("D", listOf(1.0, "x")),
                "o" to listOf("D", listOf(1.0, 1e9)),
                "p" to listOf("D", listOf(1.0, 0.5)),
            ),
        )
        assertEquals(emptyMap(), decoded)
    }

    @Test
    fun `reads traits from JSON text, keeping nested nulls and every number a double`() {
        val traits = BridgeValues.traits(
            """{"plan":"pro","age":42,"ok":true,"none":null,"nested":{"tags":["a",null],"deep":{"x":null,"n":1.5}}}""",
        )
        assertEquals(
            mapOf(
                "plan" to "pro",
                "age" to 42.0,
                "ok" to true,
                "none" to null,
                "nested" to mapOf("tags" to listOf("a", null), "deep" to mapOf("x" to null, "n" to 1.5)),
            ),
            traits,
        )
    }

    @Test
    fun `reads no traits from text that is not a JSON object`() {
        assertEquals(null, BridgeValues.traits("[1]"))
        assertEquals(null, BridgeValues.traits("{"))
    }
}
