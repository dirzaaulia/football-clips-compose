package com.dirzaaulia.footballclips.data.affiliate

import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue

class AffiliateClubSelectorTest {

    private val sampleClubs = listOf(
        SupportedClub(id = "359", teamId = 359, name = "Arsenal", shortName = "Arsenal", crestUrl = "arsenal.png"),
        SupportedClub(id = "363", teamId = 363, name = "Chelsea", shortName = "Chelsea", crestUrl = "chelsea.png"),
        SupportedClub(id = "86", teamId = 86, name = "Real Madrid", shortName = "Real Madrid", crestUrl = "madrid.png"),
    )

    @Test
    fun `rotates sequentially across all followed My Clubs`() {
        val favs = setOf("359", "363", "86")
        val picked = (0 until 3).map { seed ->
            resolvePriorityAffiliateClub(
                explicitClub = null,
                favoriteClubIds = favs,
                supportedClubs = sampleClubs,
                slotSeed = seed,
            )
        }
        assertTrue(picked.all { it.isMyClub })
        assertEquals(listOf("Arsenal", "Chelsea", "Real Madrid"), picked.map { it.name })
    }

    @Test
    fun `rotates across diverse popular clubs when My Clubs is empty`() {
        val names = (0 until 6).map { seed ->
            resolvePriorityAffiliateClub(
                explicitClub = null,
                favoriteClubIds = emptySet(),
                supportedClubs = sampleClubs,
                slotSeed = seed,
            )
        }
        assertTrue(names.all { !it.isMyClub })
        assertEquals(6, names.map { it.name }.toSet().size)
        assertFalse(names.all { it.name == "Arsenal" })
    }

    @Test
    fun `nextSlotSeed increments monotonically with distinct consecutive seeds`() {
        val first = AffiliateSlotSequence.nextSlotSeed()
        val second = AffiliateSlotSequence.nextSlotSeed()
        val third = AffiliateSlotSequence.nextSlotSeed()
        assertNotEquals(first, second)
        assertNotEquals(second, third)
        assertEquals(first + 1, second)
        assertEquals(second + 1, third)
    }

    @Test
    fun `adjacent house slots differ even with a single followed club`() {
        val slots = (0 until 6).map { resolveHouseSlot(setOf("359"), sampleClubs, it) }
        val looks = slots.map { if (it.isProPromo) "pro" else it.club.name }
        looks.zipWithNext().forEach { (a, b) -> assertNotEquals(a, b) }
        assertEquals(listOf("Arsenal", "pro"), listOf(looks[0], looks[2]))
        assertFalse(slots[1].club.isMyClub)
    }

    @Test
    fun `house slots without followed clubs use different clubs and a Pro turn`() {
        val slots = (0 until 6).map { resolveHouseSlot(emptySet(), sampleClubs, it) }
        assertEquals(4, slots.filterNot { it.isProPromo }.map { it.club.name }.toSet().size)
        assertEquals(listOf(2, 5), slots.indices.filter { slots[it].isProPromo })
    }
}
