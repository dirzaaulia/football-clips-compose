package com.dirzaaulia.footballclips.data.cache

actual class SwrLock actual constructor() {
    private val monitor = Any()

    actual fun <T> withLock(block: () -> T): T = synchronized(monitor) {
        block()
    }
}
