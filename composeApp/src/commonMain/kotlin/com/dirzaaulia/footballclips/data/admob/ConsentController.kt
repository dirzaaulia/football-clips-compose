package com.dirzaaulia.footballclips.data.admob

import kotlinx.coroutines.flow.StateFlow

/**
 * Coordinates user privacy consent (UMP / Consent Mode) before ad SDK initialization.
 */
expect object ConsentController {
    val canRequestAds: StateFlow<Boolean>
    val isPrivacyOptionsRequired: StateFlow<Boolean>
    fun registerOnRevokedListener(listener: () -> Unit)
    fun unregisterOnRevokedListener(listener: () -> Unit)
    fun showPrivacyOptionsForm(onDismissed: () -> Unit = {})
}
