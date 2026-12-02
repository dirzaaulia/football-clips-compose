package com.dirzaaulia.footballclips.data.admob

import kotlinx.coroutines.flow.StateFlow

/**
 * Detects Private DNS / network-level ad blocking while general internet connectivity is healthy.
 */
expect class AdBlockerDetector {
    val isAdBlocked: StateFlow<Boolean>
    fun isPrivateDnsActive(): Boolean
    fun recordAdNetworkFailure()
    fun recordAdLoaded()
    fun refreshNetworkSignals()
}
