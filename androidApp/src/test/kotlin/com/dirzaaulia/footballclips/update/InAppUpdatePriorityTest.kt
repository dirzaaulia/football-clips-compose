package com.dirzaaulia.footballclips.update

import com.google.android.play.core.install.model.AppUpdateType
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class InAppUpdatePriorityTest {

    @Test
    fun priorityLevelsZeroAndOne_returnNullForSilentUpdates() {
        assertNull(InAppUpdateManager.resolveUpdateType(priority = 0, stalenessDays = null))
        assertNull(InAppUpdateManager.resolveUpdateType(priority = 1, stalenessDays = 30))
    }

    @Test
    fun priorityLevelTwoAndFreshThree_returnFlexible() {
        assertEquals(AppUpdateType.FLEXIBLE, InAppUpdateManager.resolveUpdateType(priority = 2, stalenessDays = 0))
        assertEquals(AppUpdateType.FLEXIBLE, InAppUpdateManager.resolveUpdateType(priority = 3, stalenessDays = 13))
    }

    @Test
    fun staleLevelThreeAndLevelsFourFive_returnImmediate() {
        assertEquals(AppUpdateType.IMMEDIATE, InAppUpdateManager.resolveUpdateType(priority = 3, stalenessDays = 14))
        assertEquals(AppUpdateType.IMMEDIATE, InAppUpdateManager.resolveUpdateType(priority = 4, stalenessDays = 0))
        assertEquals(AppUpdateType.IMMEDIATE, InAppUpdateManager.resolveUpdateType(priority = 5, stalenessDays = null))
    }
}
