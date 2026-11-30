package com.dirzaaulia.footballclips.domain.usecase

import com.dirzaaulia.footballclips.data.billing.CustomerInfoModel
import com.dirzaaulia.footballclips.data.model.remote.Profile

class ResolvePremiumStateUseCase {
    operator fun invoke(
        billingPremium: Boolean,
        customerInfo: CustomerInfoModel?,
        profile: Profile?,
        debugPremium: Boolean,
        forceNonPremium: Boolean,
    ): Boolean = when {
        forceNonPremium -> false
        debugPremium -> true
        customerInfo != null && !customerInfo.isAnonymous && !customerInfo.isActive -> false
        else -> billingPremium || profile?.isPremium == true
    }

    fun isAdsRemoved(
        localAdsRemoved: Boolean,
        isPremium: Boolean,
        forceNonPremium: Boolean,
    ): Boolean = if (forceNonPremium) false else localAdsRemoved || isPremium
}
