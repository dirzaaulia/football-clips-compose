package com.dirzaaulia.footballclips.data.affiliate

import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import kotlin.math.abs
import kotlin.random.Random

internal data class PriorityAffiliateClub(
    val name: String,
    val crestUrl: String?,
    val isMyClub: Boolean,
)

internal object AffiliateSlotSequence {
    private val sessionOffset: Int = Random.nextInt(0, 10_000)
    private var counter: Int = 0

    fun nextSlotSeed(): Int {
        val seed = sessionOffset + counter
        counter += 1
        return seed
    }
}

private val POPULAR_FALLBACK_CLUBS = listOf(
    "Real Madrid",
    "Barcelona",
    "Liverpool",
    "Manchester City",
    "Chelsea",
    "Arsenal",
    "Bayern Munich",
    "Inter Milan",
    "AC Milan",
    "PSG",
    "Manchester United",
    "Juventus",
)

internal fun resolvePriorityAffiliateClub(
    explicitClub: String?,
    favoriteClubIds: Set<String>,
    supportedClubs: List<SupportedClub>,
    slotSeed: Int = 0,
): PriorityAffiliateClub {
    val cleanExplicit = explicitClub?.trim().orEmpty()
    if (cleanExplicit.isNotEmpty()) {
        val matched = findClubByToken(cleanExplicit, supportedClubs)
        val isFav = matched != null && isClubFavorited(matched, favoriteClubIds)
        return PriorityAffiliateClub(
            name = cleanExplicit,
            crestUrl = matched?.crestUrl?.takeIf { it.isNotBlank() },
            isMyClub = isFav,
        )
    }
    if (favoriteClubIds.isNotEmpty()) {
        resolveFavoriteAffiliateClub(favoriteClubIds, supportedClubs, slotSeed)?.let { return it }
    }
    val popularName = POPULAR_FALLBACK_CLUBS[abs(slotSeed) % POPULAR_FALLBACK_CLUBS.size]
    val popularMatch = findClubByToken(popularName, supportedClubs)
    return PriorityAffiliateClub(
        name = popularName,
        crestUrl = popularMatch?.crestUrl?.takeIf { it.isNotBlank() },
        isMyClub = false,
    )
}

/** One first-party slot: which club to show, or the Pro upsell instead of a club. */
internal data class HouseSlot(
    val club: PriorityAffiliateClub,
    val isProPromo: Boolean,
)

private const val HOUSE_ROTATION = 3

/** Neighbouring slots take turns (followed club, another club, Pro) so they never look identical. */
internal fun resolveHouseSlot(
    favoriteClubIds: Set<String>,
    supportedClubs: List<SupportedClub>,
    slotSeed: Int,
): HouseSlot {
    val turn = slotSeed.mod(HOUSE_ROTATION)
    val round = slotSeed.floorDiv(HOUSE_ROTATION)
    val followed = if (turn == 0 && favoriteClubIds.isNotEmpty()) {
        resolveFavoriteAffiliateClub(favoriteClubIds, supportedClubs, round)
    } else {
        null
    }
    val club = followed ?: popularClubNotFollowed(favoriteClubIds, supportedClubs, round * 2 + turn)
    return HouseSlot(club = club, isProPromo = turn == HOUSE_ROTATION - 1)
}

private fun popularClubNotFollowed(
    favoriteClubIds: Set<String>,
    supportedClubs: List<SupportedClub>,
    index: Int,
): PriorityAffiliateClub {
    val pool = POPULAR_FALLBACK_CLUBS.filterNot { name ->
        val match = findClubByToken(name, supportedClubs)
        if (match != null) isClubFavorited(match, favoriteClubIds) else favoriteClubIds.any { it.equals(name, ignoreCase = true) }
    }.ifEmpty { POPULAR_FALLBACK_CLUBS }
    return resolvePriorityAffiliateClub(pool[index.mod(pool.size)], emptySet(), supportedClubs)
}

private fun resolveFavoriteAffiliateClub(
    favoriteClubIds: Set<String>,
    supportedClubs: List<SupportedClub>,
    slotSeed: Int,
): PriorityAffiliateClub? {
    val followed = supportedClubs
        .filter { isClubFavorited(it, favoriteClubIds) }
        .sortedBy { it.name.lowercase() }
    if (followed.isNotEmpty()) {
        val pick = followed[abs(slotSeed) % followed.size]
        return PriorityAffiliateClub(
            name = pick.shortName?.takeIf { it.isNotBlank() } ?: pick.name,
            crestUrl = pick.crestUrl?.takeIf { it.isNotBlank() },
            isMyClub = true,
        )
    }
    val namedIds = favoriteClubIds.filter { token -> token.any { it.isLetter() } }.sorted()
    if (namedIds.isNotEmpty()) {
        val pickName = namedIds[abs(slotSeed) % namedIds.size]
        return PriorityAffiliateClub(name = pickName, crestUrl = null, isMyClub = true)
    }
    return null
}

private fun findClubByToken(
    token: String,
    supportedClubs: List<SupportedClub>,
): SupportedClub? {
    val lower = token.lowercase().trim()
    return supportedClubs.firstOrNull { club ->
        club.id.equals(lower, ignoreCase = true) ||
            club.name.equals(lower, ignoreCase = true) ||
            club.shortName?.equals(lower, ignoreCase = true) == true
    }
}

private fun isClubFavorited(
    club: SupportedClub,
    favoriteClubIds: Set<String>,
): Boolean = favoriteClubIds.any { fav ->
    fav.equals(club.id, ignoreCase = true) ||
        fav.equals(club.name, ignoreCase = true) ||
        (!club.shortName.isNullOrBlank() && fav.equals(club.shortName, ignoreCase = true))
}
