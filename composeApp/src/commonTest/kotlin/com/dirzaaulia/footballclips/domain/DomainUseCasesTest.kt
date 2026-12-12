package com.dirzaaulia.footballclips.domain

import com.dirzaaulia.footballclips.data.billing.CustomerInfoModel
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.model.remote.Profile
import com.dirzaaulia.footballclips.domain.usecase.LoadShortsFeedUseCase
import com.dirzaaulia.footballclips.domain.usecase.ResolvePremiumStateUseCase
import com.dirzaaulia.footballclips.testutil.FakeShortsRepository
import kotlinx.coroutines.runBlocking
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class DomainUseCasesTest {

    @Test
    fun loadShortsFeedUseCase_filtersByCategoryAndPaginates() = runBlocking {
        val repo = FakeShortsRepository()
        val useCase = LoadShortsFeedUseCase(repo)

        val moments = useCase(category = "MOMENTS", limit = 3, offset = 0)
        assertTrue(moments is NetworkResult.Success)
        assertEquals(3, moments.data.size)
        assertTrue(moments.data.all { it.category == "MOMENTS" })

        val paged = useCase(category = "ALL", limit = 4, offset = 4)
        assertTrue(paged is NetworkResult.Success)
        assertEquals(4, paged.data.size)
        assertEquals("short_5", paged.data.first().id)
    }

    @Test
    fun resolvePremiumStateUseCase_enforcesPriorityAndForceNonPremiumOverride() {
        val useCase = ResolvePremiumStateUseCase()
        val activeCustomer = CustomerInfoModel(platform = "android", userId = "u1", isActive = true)
        val expiredCustomer = CustomerInfoModel(platform = "android", userId = "u1", isActive = false, isAnonymous = false)
        val proProfile = Profile(id = "u1", isPremium = true)

        assertFalse(
            useCase(
                billingPremium = true,
                customerInfo = activeCustomer,
                profile = proProfile,
                debugPremium = true,
                forceNonPremium = true,
            ),
        )
        assertTrue(
            useCase(
                billingPremium = false,
                customerInfo = null,
                profile = null,
                debugPremium = true,
                forceNonPremium = false,
            ),
        )
        assertTrue(
            useCase(
                billingPremium = false,
                customerInfo = expiredCustomer,
                profile = proProfile,
                debugPremium = false,
                forceNonPremium = false,
            ),
        )
        assertFalse(
            useCase(
                billingPremium = false,
                customerInfo = expiredCustomer,
                profile = null,
                debugPremium = false,
                forceNonPremium = false,
            ),
        )
        assertTrue(
            useCase(
                billingPremium = false,
                customerInfo = null,
                profile = proProfile,
                debugPremium = false,
                forceNonPremium = false,
            ),
        )
        assertTrue(useCase.isAdsRemoved(localAdsRemoved = false, isPremium = true, forceNonPremium = false))
        assertFalse(useCase.isAdsRemoved(localAdsRemoved = true, isPremium = true, forceNonPremium = true))
    }
}
