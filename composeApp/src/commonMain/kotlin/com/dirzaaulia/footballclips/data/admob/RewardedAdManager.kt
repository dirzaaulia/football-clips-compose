package com.dirzaaulia.footballclips.data.admob

import kotlinx.coroutines.flow.StateFlow

/**
 * Loads and shows UMP-consent-gated rewarded ads to unlock single-match Pro Lab previews.
 */
expect class RewardedAdManager {
    val isConfigured: Boolean
    val isRewardedReady: StateFlow<Boolean>
    fun preload()
    fun showRewardedForPreview(
        onRewardEarned: () -> Unit,
        onUnavailable: () -> Unit = {},
    )
}
