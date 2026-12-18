package com.dirzaaulia.footballclips.domain.model

import com.dirzaaulia.footballclips.util.GeoCountryCache
import com.dirzaaulia.footballclips.util.getDeviceCountryCode

/** An alternate highlight that opens countries the primary and backup miss. */
data class AltVideo(
    val videoId: String,
    val region: RegionRestriction,
)

/** What the player needs: the video to start with, its own region data, and one open video to fall back to. */
data class PlaybackTarget(
    val videoId: String,
    val regionInfo: RegionRestriction?,
    val backupVideoId: String?,
    val backupRegionInfo: RegionRestriction?,
)

private data class PlayCandidate(
    val id: String,
    val region: RegionRestriction?,
)

private fun playCandidates(
    videoId: String,
    backupVideoId: String?,
    regionInfo: RegionRestriction?,
    backupRegionInfo: RegionRestriction?,
    altVideos: List<AltVideo>,
): List<PlayCandidate> {
    val all = buildList {
        add(PlayCandidate(videoId, regionInfo))
        if (!backupVideoId.isNullOrBlank()) add(PlayCandidate(backupVideoId, backupRegionInfo))
        altVideos.forEach { add(PlayCandidate(it.videoId, it.region)) }
    }
    return all.distinctBy { it.id }
}

private fun List<PlayCandidate>.open(userCountry: String?) = filter { it.region?.isSupportedIn(userCountry) ?: true }

/**
 * Picks the video the player starts with: among the primary, the backup and the alternates, the first one the
 * user's country can watch, embeddable first. When every video is blocked the primary stays, so the player can
 * show the region message. Shared by the player and by card thumbnails so a thumbnail never differs from what plays.
 */
fun resolvePlayableVideoId(
    videoId: String,
    backupVideoId: String?,
    userCountry: String?,
    regionInfo: RegionRestriction?,
    backupRegionInfo: RegionRestriction?,
    altVideos: List<AltVideo> = emptyList(),
): String {
    val open = playCandidates(videoId, backupVideoId, regionInfo, backupRegionInfo, altVideos).open(userCountry)
    val chosen = open.firstOrNull { it.region?.embeddable != false } ?: open.firstOrNull()
    return chosen?.id ?: videoId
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
        altVideos = altVideos,
    )
}

/** Whether any linked video (primary, backup or alternate) can play in the user's country. Unknown country counts as yes. */
fun Match.isWatchableIn(userCountry: String? = currentUserCountry()): Boolean {
    val hasBackup = !backupHighlightVideoId.isNullOrBlank() && backupHighlightVideoId != highlightVideoId
    return (youtubeRegionInfo?.isSupportedIn(userCountry) ?: true) ||
        (hasBackup && (backupYoutubeRegionInfo?.isSupportedIn(userCountry) ?: true)) ||
        altVideos.any { it.region.isSupportedIn(userCountry) }
}

/**
 * The video and region data for the player. Without alternates this is exactly the primary/backup pair; with
 * alternates the player starts on the video the user's country can watch and keeps one more open video to fall back to.
 */
fun Match.playbackTarget(videoId: String, userCountry: String? = currentUserCountry()): PlaybackTarget {
    val legacy = PlaybackTarget(videoId, youtubeRegionInfo, backupHighlightVideoId, backupYoutubeRegionInfo)
    if (altVideos.isEmpty()) return legacy
    val all = playCandidates(videoId, backupHighlightVideoId, youtubeRegionInfo, backupYoutubeRegionInfo, altVideos)
    val chosenId = resolvePlayableVideoId(
        videoId, backupHighlightVideoId, userCountry, youtubeRegionInfo, backupYoutubeRegionInfo, altVideos,
    )
    val chosen = all.first { it.id == chosenId }
    val other = all.open(userCountry).firstOrNull { it.id != chosenId }
    return PlaybackTarget(chosen.id, chosen.region, other?.id, other?.region)
}
