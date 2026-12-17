package com.dirzaaulia.footballclips.domain.model

import com.dirzaaulia.footballclips.util.GeoCountryCache
import com.dirzaaulia.footballclips.util.getDeviceCountryCode

/**
 * Picks the video the player starts with: the primary, unless it is blocked in the user's
 * country or not embeddable and the backup can play instead. Shared by the player and by
 * card thumbnails so a thumbnail never differs from the video that plays.
 */
fun resolvePlayableVideoId(
    videoId: String,
    backupVideoId: String?,
    userCountry: String?,
    regionInfo: RegionRestriction?,
    backupRegionInfo: RegionRestriction?,
): String {
    val hasBackup = !backupVideoId.isNullOrBlank() && backupVideoId != videoId
    val isPrimaryAllowed = regionInfo?.isSupportedIn(userCountry) ?: true
    val isBackupAllowed = hasBackup && (backupRegionInfo?.isSupportedIn(userCountry) ?: true)
    val isPrimaryEmbeddable = regionInfo?.embeddable != false
    val isBackupEmbeddable = hasBackup && (backupRegionInfo?.embeddable != false)
    return when {
        !isPrimaryAllowed && isBackupAllowed -> backupVideoId.orEmpty()
        isPrimaryAllowed && !isPrimaryEmbeddable && isBackupAllowed && isBackupEmbeddable -> backupVideoId.orEmpty()
        else -> videoId
    }
}

fun currentUserCountry(): String =
    GeoCountryCache.ipCountryCode?.takeIf { it.length == 2 } ?: getDeviceCountryCode()

fun Match.playableVideoId(userCountry: String? = currentUserCountry()): String? {
    val primary = highlightVideoId?.takeIf { it.isNotBlank() } ?: return backupHighlightVideoId
    return resolvePlayableVideoId(
        videoId = primary,
        backupVideoId = backupHighlightVideoId,
        userCountry = userCountry,
        regionInfo = youtubeRegionInfo,
        backupRegionInfo = backupYoutubeRegionInfo,
    )
}

/** Whether the primary or the backup highlight can play in the user's country. Unknown country counts as yes. */
fun Match.isWatchableIn(userCountry: String? = currentUserCountry()): Boolean {
    val primaryAllowed = youtubeRegionInfo?.isSupportedIn(userCountry) ?: true
    if (primaryAllowed) return true
    val hasBackup = !backupHighlightVideoId.isNullOrBlank() && backupHighlightVideoId != highlightVideoId
    return hasBackup && (backupYoutubeRegionInfo?.isSupportedIn(userCountry) ?: true)
}
