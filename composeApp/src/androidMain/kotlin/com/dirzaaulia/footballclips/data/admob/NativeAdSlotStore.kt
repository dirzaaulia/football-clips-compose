package com.dirzaaulia.footballclips.data.admob

import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAd

/**
 * Keeps the native ad each list slot already received, so scrolling back shows the same ad
 * without another request. Least recently used ads are destroyed. Main thread only.
 */
object NativeAdSlotStore {
    private const val MAX_SLOTS = 8
    private const val EXPIRATION_MS = 60 * 60 * 1000L

    private class Entry(val ad: NativeAd, val storedAt: Long = System.currentTimeMillis())

    private val slots = LinkedHashMap<String, Entry>(MAX_SLOTS, 0.75f, true)

    fun get(slotKey: String): NativeAd? {
        val entry = slots[slotKey] ?: return null
        if (System.currentTimeMillis() - entry.storedAt < EXPIRATION_MS) return entry.ad
        remove(slotKey)
        return null
    }

    fun put(slotKey: String, ad: NativeAd) {
        slots.put(slotKey, Entry(ad))?.takeIf { it.ad !== ad }?.ad?.destroy()
        while (slots.size > MAX_SLOTS) {
            val eldest = slots.keys.first()
            remove(eldest)
        }
    }

    fun remove(slotKey: String) {
        slots.remove(slotKey)?.ad?.destroy()
    }

    fun clear() {
        slots.values.forEach { it.ad.destroy() }
        slots.clear()
    }
}
