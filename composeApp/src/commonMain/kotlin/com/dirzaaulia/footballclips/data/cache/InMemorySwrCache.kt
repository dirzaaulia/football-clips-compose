package com.dirzaaulia.footballclips.data.cache

import kotlin.time.Clock

class InMemorySwrCache<K, V>(
    private val ttlMillis: Long = 300_000L,
    private val maxEntries: Int = 200,
) {
    private data class CacheEntry<V>(
        val data: V,
        val timestamp: Long,
    )

    private val lock = SwrLock()
    private val storage = LinkedHashMap<K, CacheEntry<V>>()

    fun get(key: K): V? = lock.withLock {
        val entry = storage.remove(key) ?: return@withLock null
        storage[key] = entry
        val now = Clock.System.now().toEpochMilliseconds()
        if (now - entry.timestamp > ttlMillis) {
            return@withLock null
        }
        entry.data
    }

    fun getStale(key: K): V? = lock.withLock {
        storage[key]?.data
    }

    fun isStale(key: K): Boolean = lock.withLock {
        val entry = storage[key] ?: return@withLock true
        val now = Clock.System.now().toEpochMilliseconds()
        now - entry.timestamp > ttlMillis
    }

    fun put(key: K, value: V) = lock.withLock {
        val now = Clock.System.now().toEpochMilliseconds()
        storage.remove(key)
        if (maxEntries > 0) {
            while (storage.size >= maxEntries) {
                val oldestKey = storage.keys.firstOrNull() ?: break
                storage.remove(oldestKey)
            }
            storage[key] = CacheEntry(
                data = value,
                timestamp = now,
            )
        }
    }

    fun clear() = lock.withLock {
        storage.clear()
    }
}
