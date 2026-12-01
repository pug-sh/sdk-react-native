package sh.pug.reactnative.bridge

import java.math.BigInteger
import java.util.Date
import kotlin.time.Duration
import kotlin.time.Duration.Companion.nanoseconds
import kotlin.time.Duration.Companion.seconds
import org.json.JSONArray
import org.json.JSONObject

// Imports nothing from Android or React Native but org.json, which tools/jvm-tests takes from Maven Central, so
// it compiles this package on a plain JVM.

/**
 * The properties of `track()` as the JS layer sends them (src/values.ts): each a `[tag, value]` pair,
 * because the bridge turns every number into a Double and a Date into an empty map.
 */
internal object BridgeValues {
    // Number.MAX_SAFE_INTEGER: a whole Double up to it converts to Long exactly.
    private const val MAX_SAFE_INTEGER = 9_007_199_254_740_991.0
    private const val NANOS_PER_SECOND = 1_000_000_000.0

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
        "D" -> (value as? List<*>)?.takeIf { it.size == 2 }?.let { duration(it[0], it[1]) }
        else -> null
    }

    // toLong() saturates and a Duration past its range is infinite, so a duration too long for either still
    // reaches the native SDK as one beyond its ±10,000 years, which it reports.
    private fun duration(seconds: Any?, nanos: Any?): Duration? {
        val wholeSeconds = (seconds as? Number)?.toDouble()?.takeUnless { it.isNaN() } ?: return null
        val nanosOfSecond = (nanos as? Number)?.toDouble()
            ?.takeIf { it == Math.floor(it) && Math.abs(it) < NANOS_PER_SECOND } ?: return null
        return wholeSeconds.toLong().seconds + nanosOfSecond.toLong().nanoseconds
    }

    /**
     * The traits of `identify()`, which the JS layer sends as JSON text because React Native drops a null nested
     * in an object on iOS. Every number becomes a Double, as a ReadableMap gives it, so the native SDK maps the
     * traits as before. Null for text that is not a JSON object.
     */
    fun traits(json: String): Map<String, Any?>? = try {
        objectOf(JSONObject(json))
    } catch (_: Exception) {
        null
    }

    private fun objectOf(json: JSONObject): Map<String, Any?> =
        json.keys().asSequence().associateWith { fromJson(json.opt(it)) }

    private fun fromJson(value: Any?): Any? = when (value) {
        JSONObject.NULL, null -> null
        is JSONObject -> objectOf(value)
        is JSONArray -> (0 until value.length()).map { fromJson(value.opt(it)) }
        is Number -> value.toDouble()
        else -> value
    }

    private fun integral(value: Double): Any =
        if (value == Math.floor(value) && Math.abs(value) <= MAX_SAFE_INTEGER) value.toLong() else value
}

private fun String.toBigIntegerOrNull(): BigInteger? = try {
    BigInteger(this)
} catch (_: NumberFormatException) {
    null
}
