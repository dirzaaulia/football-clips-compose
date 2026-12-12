package com.dirzaaulia.footballclips.ui.info

import androidx.compose.ui.platform.UriHandler
import com.dirzaaulia.footballclips.data.model.remote.Profile

internal data class InfoSettingsUiProps(
    val profile: Profile?,
    val isPremium: Boolean,
    val isDarkMode: Boolean,
    val isSpoilerFree: Boolean,
    val isMerchandiseEnabled: Boolean,
    val favoriteCount: Int,
    val uriHandler: UriHandler,
    val onSignIn: () -> Unit,
    val onSignOut: () -> Unit,
    val onToggleDarkMode: (Boolean) -> Unit,
    val onToggleSpoilerFree: (Boolean) -> Unit,
    val onOpenMyClubs: () -> Unit,
    val onToggleMerchandise: (Boolean) -> Unit,
    val onShowPaywall: () -> Unit,
    val onCheckUpdates: () -> Unit = {},
    val offerings: Any? = null,
    val onPurchaseTip: (Any) -> Unit = {},
    val onOpenDeveloperOptions: (() -> Unit)? = null,
)
