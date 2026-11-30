package com.dirzaaulia.footballclips.ui.shorts

import com.dirzaaulia.footballclips.domain.model.FootballShort
import kotlinx.collections.immutable.ImmutableList
import kotlinx.collections.immutable.persistentListOf
import kotlinx.collections.immutable.toImmutableList

internal fun buildShortsFeedItems(
    shorts: List<FootballShort>,
    isAdsRemoved: Boolean,
): ImmutableList<ShortsFeedItem> {
    if (shorts.isEmpty()) return persistentListOf()
    val items = mutableListOf<ShortsFeedItem>()
    var adIndex = 0
    shorts.forEachIndexed { index, short ->
        items.add(ShortsFeedItem.Video(short, itemKey = "${short.youtubeVideoId}_$index"))
        if (!isAdsRemoved && (index + 1) % 6 == 0) {
            items.add(ShortsFeedItem.Ad(adIndex++))
        }
    }
    return items.toImmutableList()
}

internal fun appendShortsFeedItems(
    currentItems: List<ShortsFeedItem>,
    newShorts: List<FootballShort>,
    isAdsRemoved: Boolean,
): ImmutableList<ShortsFeedItem> {
    if (newShorts.isEmpty()) return currentItems.toImmutableList()
    val items = currentItems.toMutableList()
    var videoCount = currentItems.count { it is ShortsFeedItem.Video }
    var adIndex = currentItems.count { it is ShortsFeedItem.Ad }

    newShorts.forEach { short ->
        val key = "${short.youtubeVideoId}_${items.size}"
        items.add(ShortsFeedItem.Video(short, itemKey = key))
        videoCount++
        if (!isAdsRemoved && videoCount % 6 == 0) {
            items.add(ShortsFeedItem.Ad(adIndex++))
        }
    }
    return items.toImmutableList()
}

internal fun createLoopFallbackBatch(
    cachedShorts: List<FootballShort>,
    currentItems: List<ShortsFeedItem>,
    isAdsRemoved: Boolean,
): ImmutableList<ShortsFeedItem> {
    if (cachedShorts.isEmpty()) return currentItems.toImmutableList()
    val loopedBatch = cachedShorts.shuffled().take(12)
    return appendShortsFeedItems(currentItems, loopedBatch, isAdsRemoved)
}

internal fun filterOutFailedAd(
    items: List<ShortsFeedItem>,
    adIndex: Int,
): ImmutableList<ShortsFeedItem> = items
    .filterNot { it is ShortsFeedItem.Ad && it.adIndex == adIndex }
    .toImmutableList()
