package sh.pug.reactnative.bridge

import java.math.BigInteger
import java.util.Date
import kotlin.test.Test
import kotlin.test.assertEquals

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
            ),
        )
        assertEquals(emptyMap(), decoded)
    }
}
