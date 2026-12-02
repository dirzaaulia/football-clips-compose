package com.dirzaaulia.footballclips.data.cache

/**
 * Multiplatform synchronization primitive guarding SWR cache operations.
 */
expect class SwrLock() {
    fun <T> withLock(block: () -> T): T
}
