package com.dirzaaulia.footballclips.ui.info

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.statusBars
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.ui.components.common.MyClubsBottomSheet
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallBottomSheet
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.home.purchasePackage
import com.dirzaaulia.footballclips.ui.home.restorePurchases
import com.dirzaaulia.footballclips.ui.home.retryOfferings
import com.dirzaaulia.footballclips.ui.home.setDarkMode
import com.dirzaaulia.footballclips.ui.home.signIn
import com.dirzaaulia.footballclips.ui.home.signOut
import com.dirzaaulia.footballclips.ui.home.toggleFavoriteClub
import kotlinx.coroutines.launch
import org.koin.compose.koinInject
import org.koin.compose.viewmodel.koinViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InfoScreen(
    onNavigateToStore: () -> Unit = {},
    onBack: () -> Unit = {},
    modifier: Modifier = Modifier,
    sharedHomeViewModel: HomeViewModel? = null,
) {
    val isPreview = LocalInspectionMode.current
    val uriHandler = LocalUriHandler.current
    val scrollState = rememberScrollState()
    val preferenceManager: PreferenceManager? = if (!isPreview) koinInject() else null
    val homeViewModel: HomeViewModel? = sharedHomeViewModel ?: if (!isPreview) koinViewModel() else null
    val analytics: AppAnalytics? = if (!isPreview) koinInject() else null
    val isPremium = homeViewModel?.isPremium?.collectAsStateWithLifecycle()?.value ?: true
    val isMerchandiseEnabled = homeViewModel?.isMerchandiseEnabled?.collectAsStateWithLifecycle()?.value
        ?: (preferenceManager?.isMerchandiseEnabled?.collectAsStateWithLifecycle(initialValue = true)?.value ?: true)
    val isDarkMode = homeViewModel?.isDarkMode?.collectAsStateWithLifecycle()?.value ?: true
    val isSpoilerFree = homeViewModel?.isSpoilerFreeMode?.collectAsStateWithLifecycle()?.value
        ?: (preferenceManager?.isSpoilerFreeMode?.collectAsStateWithLifecycle(initialValue = false)?.value ?: false)
    val favoriteClubs = homeViewModel?.favoriteClubs?.collectAsStateWithLifecycle()?.value ?: emptySet()
    val supportedClubs = homeViewModel?.supportedClubs?.collectAsStateWithLifecycle()?.value ?: emptyList()
    val profile = homeViewModel?.currentUserProfile?.collectAsStateWithLifecycle(initialValue = null)?.value
    val customerInfo = homeViewModel?.customerInfo?.collectAsStateWithLifecycle(initialValue = null)?.value
    val offerings = homeViewModel?.offerings?.collectAsStateWithLifecycle()?.value
    val isBillingLoading = homeViewModel?.isBillingLoading?.collectAsStateWithLifecycle()?.value ?: false
    var showPaywall by remember { mutableStateOf(false) }
    var showMyClubsSheet by remember { mutableStateOf(false) }

    val coroutineScope = rememberCoroutineScope()
    val onToggleMerchandise: (Boolean) -> Unit = { enabled ->
        coroutineScope.launch { preferenceManager?.setMerchandiseEnabled(enabled) }
    }
    val onToggleSpoilerFree: (Boolean) -> Unit = { enabled ->
        coroutineScope.launch { preferenceManager?.setSpoilerFreeMode(enabled) }
    }
    val onCheckUpdates: () -> Unit = {
        analytics?.trackEvent(name = "check_for_updates_clicked")
        uriHandler.openUri("https://play.google.com/store/apps/details?id=com.dirzaaulia.footballclips")
    }

    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val isLandscape = maxHeight < 480.dp && maxWidth >= 480.dp
        val isWide = maxWidth >= 600.dp && !isLandscape

        val statusBarInset = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()

        Scaffold(
            modifier = Modifier.fillMaxSize(),
            topBar = {
                TopAppBar(
                    modifier = if (LocalDensity.current.fontScale >= 1.3f) Modifier else Modifier.height(50.dp + statusBarInset),
                    title = {
                        Text(
                            text = "Settings",
                            style = if (isWide) MaterialTheme.typography.headlineLarge else MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Black,
                            letterSpacing = if (isWide) 1.sp else (-0.5).sp,
                        )
                    },
                    navigationIcon = {
                        IconButton(onClick = onBack) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Back",
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.surface,
                    ),
                )
            },
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
            ) {
                if (isLandscape) {
                    InfoSettingsLandscapeGrid(
                        profile = profile,
                        isPremium = isPremium,
                        isDarkMode = isDarkMode,
                        isSpoilerFree = isSpoilerFree,
                        isMerchandiseEnabled = isMerchandiseEnabled,
                        favoriteCount = favoriteClubs.size,
                        uriHandler = uriHandler,
                        onSignIn = {
                            analytics?.trackEvent("sign_in_attempt")
                            homeViewModel?.signIn()
                        },
                        onSignOut = {
                            analytics?.trackSignOut(profile?.id)
                            homeViewModel?.signOut()
                        },
                        onToggleDarkMode = { dark -> homeViewModel?.setDarkMode(dark) },
                        onToggleSpoilerFree = onToggleSpoilerFree,
                        onOpenMyClubs = { showMyClubsSheet = true },
                        onToggleMerchandise = onToggleMerchandise,
                        onShowPaywall = {
                            analytics?.trackPaywallView("settings")
                            showPaywall = true
                        },
                        onCheckUpdates = onCheckUpdates,
                    )
                } else if (isWide) {
                    InfoSettingsWideLayout(
                        profile = profile,
                        isPremium = isPremium,
                        isDarkMode = isDarkMode,
                        isSpoilerFree = isSpoilerFree,
                        isMerchandiseEnabled = isMerchandiseEnabled,
                        favoriteCount = favoriteClubs.size,
                        scrollState = scrollState,
                        uriHandler = uriHandler,
                        onSignIn = {
                            analytics?.trackEvent("sign_in_attempt")
                            homeViewModel?.signIn()
                        },
                        onSignOut = {
                            analytics?.trackSignOut(profile?.id)
                            homeViewModel?.signOut()
                        },
                        onToggleDarkMode = { dark -> homeViewModel?.setDarkMode(dark) },
                        onToggleSpoilerFree = onToggleSpoilerFree,
                        onOpenMyClubs = { showMyClubsSheet = true },
                        onToggleMerchandise = onToggleMerchandise,
                        onShowPaywall = {
                            analytics?.trackPaywallView("settings")
                            showPaywall = true
                        },
                        onCheckUpdates = onCheckUpdates,
                    )
                } else {
                    InfoSettingsPortraitLayout(
                        profile = profile,
                        isPremium = isPremium,
                        isDarkMode = isDarkMode,
                        isSpoilerFree = isSpoilerFree,
                        isMerchandiseEnabled = isMerchandiseEnabled,
                        favoriteCount = favoriteClubs.size,
                        scrollState = scrollState,
                        uriHandler = uriHandler,
                        onSignIn = {
                            analytics?.trackEvent("sign_in_attempt")
                            homeViewModel?.signIn()
                        },
                        onSignOut = {
                            analytics?.trackSignOut(profile?.id)
                            homeViewModel?.signOut()
                        },
                        onToggleDarkMode = { dark -> homeViewModel?.setDarkMode(dark) },
                        onToggleSpoilerFree = onToggleSpoilerFree,
                        onOpenMyClubs = { showMyClubsSheet = true },
                        onToggleMerchandise = onToggleMerchandise,
                        onShowPaywall = {
                            analytics?.trackPaywallView("settings")
                            showPaywall = true
                        },
                        onCheckUpdates = onCheckUpdates,
                    )
                }
            }
        }

        if (showMyClubsSheet) {
            MyClubsBottomSheet(
                selectedClubIds = favoriteClubs,
                onToggleClub = { clubId ->
                    val isFollowed = !favoriteClubs.contains(clubId)
                    analytics?.trackClubFollow(clubId, followed = isFollowed)
                    homeViewModel?.toggleFavoriteClub(clubId)
                },
                onDismissRequest = { showMyClubsSheet = false },
                clubs = supportedClubs,
            )
        }

        if (showPaywall) {
            val offeringsError = homeViewModel?.offeringsError?.collectAsStateWithLifecycle()?.value
            PaywallBottomSheet(
                isPremium = isPremium,
                profile = profile,
                customerInfo = customerInfo,
                offerings = offerings,
                offeringsError = offeringsError,
                isLoading = isBillingLoading,
                onSignInClick = { homeViewModel?.signIn() },
                onPurchaseClick = { pkg -> homeViewModel?.purchasePackage(pkg) },
                onRestoreClick = { homeViewModel?.restorePurchases() },
                onRetryOfferings = { homeViewModel?.retryOfferings() },
                onSignOutClick = { homeViewModel?.signOut() },
                onDismiss = { showPaywall = false },
            )
        }
    }
}
