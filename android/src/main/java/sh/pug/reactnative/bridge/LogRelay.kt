package sh.pug.reactnative.bridge

/**
 * Where the native SDK's messages go: to the module that asked for them last, else to [fallback]. The SDK
 * keeps the logger it starts with, which outlives a React instance: a reload makes a new module while
 * the SDK runs on.
 */
internal class LogRelay(private val fallback: Sink) {
    fun interface Sink {
        fun log(level: String, message: String, error: Throwable?)
    }

    private var sink: Sink? = null
    private var failureReported = false

    @Synchronized
    fun attach(sink: Sink) {
        this.sink = sink
        failureReported = false
    }

    @Synchronized
    fun detach(sink: Sink) {
        if (this.sink === sink) this.sink = null
    }

    // Delivered under the lock detach() takes, so a module's invalidate() returns only once no message is
    // on its way to the emitter, which goes away with the React instance.
    fun log(level: String, message: String, error: Throwable?) {
        var failure: Throwable? = null
        val delivered = synchronized(this) {
            val current = sink
            current != null && try {
                current.log(level, message, error)
                true
            } catch (t: Throwable) {
                if (!failureReported) {
                    failureReported = true
                    failure = t
                }
                false
            }
        }
        failure?.let {
            fallback.log("warn", "Sending a message to the JavaScript logger failed; such messages are written here", it)
        }
        if (!delivered) fallback.log(level, message, error)
    }

    companion object {
        // What JavaScript receives for a message. An error's whole trace, as Logcat would show it; a warning's
        // cause, such as a failed upload that is retried, needs only its description.
        fun event(level: String, message: String, error: Throwable?): Map<String, String> = buildMap {
            put("level", level)
            put("message", message)
            if (error != null) put("error", if (level == "error") error.stackTraceToString() else error.toString())
        }
    }
}
