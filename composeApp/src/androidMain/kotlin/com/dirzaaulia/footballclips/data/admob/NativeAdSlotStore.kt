package com.dirzaaulia.footballclips.data.admob

import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAd

/**
 * Keeps the native ad each list slot already received, so scrolling back shows the same ad
 * without another request. Least recently used ads are destroyed. Main thread only.
 */
object NativeAdSlotStore {
    private const val MAX_SLOTS = 8
    private const val EXPIRATION_MS = 60 * 60 * 1000L
    private const val LOAD_FACTOR = 0.75f

    private class Entry(val ad: NativeAd, val storedAt: Long = System.currentTimeMillis())

    private val slots = LinkedHashMap<String, Entry>(MAX_SLOTS, LOAD_FACTOR, true)

    fun get(slotKey: String): NativeAd? {
        val entry = slots[slotKey]
        val fresh = entry?.takeIf { System.currentTimeMillis() - it.storedAt < EXPIRATION_MS }
        if (entry != null && fresh == null) remove(slotKey)
        return fresh?.ad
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
