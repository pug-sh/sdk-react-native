package sh.pug.reactnative.bridge

import java.math.BigInteger
import java.util.Date

// Imports nothing from Android or React Native, so tools/jvm-tests compiles this package on a plain JVM.

/**
 * The properties of `track()` as the JS layer sends them (src/values.ts): each a `[tag, value]` pair,
 * because the bridge turns every number into a Double and a Date into an empty map.
 */
internal object BridgeValues {
    // Number.MAX_SAFE_INTEGER: a whole Double up to it converts to Long exactly.
    private const val MAX_SAFE_INTEGER = 9_007_199_254_740_991.0

    /** Host values for `Pug.track`, typed as the native SDK maps them; a malformed entry is skipped. */
    fun properties(tagged: Map<String, Any?>): Map<String, Any?> {
        val decoded = LinkedHashMap<String, Any?>()
        for ((key, entry) in tagged) {
            val pair = entry as? List<*> ?: continue
            if (pair.size != 2) continue
            decode(pair[0], pair[1])?.let { decoded[key] = it }
        }
        return decoded
    }

    private fun decode(tag: Any?, value: Any?): Any? = when (tag) {
        "s" -> value as? String
        "b" -> value as? Boolean
        "i" -> (value as? Number)?.toDouble()?.let(::integral)
        // Beyond 64 bits the native SDK sends a BigInteger as the string of its digits.
        "I" -> (value as? String)?.let { it.toLongOrNull() ?: it.toBigIntegerOrNull() }
        "d" -> (value as? Number)?.toDouble()
        "t" -> (value as? Number)?.toDouble()?.takeIf { it.isFinite() }?.let { Date(it.toLong()) }
        else -> null
    }

    private fun integral(value: Double): Any =
        if (value == Math.floor(value) && Math.abs(value) <= MAX_SAFE_INTEGER) value.toLong() else value
}

private fun String.toBigIntegerOrNull(): BigInteger? = try {
    BigInteger(this)
} catch (_: NumberFormatException) {
    null
}
