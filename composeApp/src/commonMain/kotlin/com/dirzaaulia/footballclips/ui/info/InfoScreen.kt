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
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import com.dirzaaulia.footballclips.ui.components.developer.DeveloperOptionsBottomSheet
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.home.openAdInspector
import com.dirzaaulia.footballclips.ui.home.purchaseTipPackage
import com.dirzaaulia.footballclips.ui.home.setDarkMode
import com.dirzaaulia.footballclips.ui.home.setDebugPremium
import com.dirzaaulia.footballclips.ui.home.setForceNonPremium
import com.dirzaaulia.footballclips.ui.home.signIn
import com.dirzaaulia.footballclips.ui.home.signOut
import com.dirzaaulia.footballclips.util.isDeveloperModeAllowed
import kotlinx.coroutines.launch
import org.koin.compose.koinInject
import org.koin.compose.viewmodel.koinViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InfoScreen(
    onBack: () -> Unit = {},
    modifier: Modifier = Modifier,
    sharedHomeViewModel: HomeViewModel? = null,
) {
    val isPreview = LocalInspectionMode.current
    val preferenceManager: PreferenceManager? = if (!isPreview) koinInject() else null
    val homeViewModel: HomeViewModel? = sharedHomeViewModel ?: if (!isPreview) koinViewModel() else null
    val analytics: AppAnalytics? = if (!isPreview) koinInject() else null
    var showPaywall by remember { mutableStateOf(false) }
    var showMyClubsSheet by remember { mutableStateOf(false) }
    var showDevScreen by remember { mutableStateOf(false) }
    val props = rememberInfoSettingsUiProps(
        preferenceManager = preferenceManager,
        homeViewModel = homeViewModel,
        analytics = analytics,
        onOpenMyClubs = { showMyClubsSheet = true },
        onShowPaywall = { showPaywall = true },
        onOpenDeveloperOptions = if (isDeveloperModeAllowed) ({ showDevScreen = true }) else null,
    )
    InfoScreenScaffoldHost(
        props = props,
        homeViewModel = homeViewModel,
        preferenceManager = preferenceManager,
        analytics = analytics,
        showPaywall = showPaywall,
        showMyClubsSheet = showMyClubsSheet,
        showDevScreen = showDevScreen,
        onDismissMyClubs = { showMyClubsSheet = false },
        onDismissPaywall = { showPaywall = false },
        onDismissDevScreen = { showDevScreen = false },
        onBack = onBack,
        modifier = modifier,
    )
}

@Composable
private fun rememberInfoSettingsUiProps(
    preferenceManager: PreferenceManager?,
    homeViewModel: HomeViewModel?,
    analytics: AppAnalytics?,
    onOpenMyClubs: () -> Unit,
    onShowPaywall: () -> Unit,
    onOpenDeveloperOptions: (() -> Unit)?,
): InfoSettingsUiProps {
    val uriHandler = LocalUriHandler.current
    val scope = rememberCoroutineScope()
    val isPremium = homeViewModel?.isPremium?.collectAsStateWithLifecycle()?.value ?: true
    val isMerchandise = homeViewModel?.isMerchandiseEnabled?.collectAsStateWithLifecycle()?.value
        ?: (preferenceManager?.isMerchandiseEnabled?.collectAsStateWithLifecycle(true)?.value ?: true)
    val isDarkMode = homeViewModel?.isDarkMode?.collectAsStateWithLifecycle()?.value ?: true
    val isSpoilerFree = homeViewModel?.isSpoilerFreeMode?.collectAsStateWithLifecycle()?.value
        ?: (preferenceManager?.isSpoilerFreeMode?.collectAsStateWithLifecycle(false)?.value ?: false)
    val favoriteClubs = homeViewModel?.favoriteClubs?.collectAsStateWithLifecycle()?.value ?: emptySet()
    val profile = homeViewModel?.currentUserProfile?.collectAsStateWithLifecycle(null)?.value
    val offerings = homeViewModel?.offerings?.collectAsStateWithLifecycle()?.value
    return InfoSettingsUiProps(
        profile, isPremium, isDarkMode, isSpoilerFree, isMerchandise, favoriteClubs.size, uriHandler,
        onSignIn = { analytics?.trackEvent("sign_in_attempt"); homeViewModel?.signIn() },
        onSignOut = { analytics?.trackSignOut(profile?.id); homeViewModel?.signOut() },
        onToggleDarkMode = { homeViewModel?.setDarkMode(it) },
        onToggleSpoilerFree = { scope.launch { preferenceManager?.setSpoilerFreeMode(it) } },
        onOpenMyClubs = onOpenMyClubs,
        onToggleMerchandise = { scope.launch { preferenceManager?.setMerchandiseEnabled(it) } },
        onShowPaywall = { analytics?.trackPaywallView("settings"); onShowPaywall() },
        onCheckUpdates = {
            analytics?.trackEvent("check_for_updates_clicked")
            uriHandler.openUri("https://play.google.com/store/apps/details?id=com.dirzaaulia.footballclips")
        },
        offerings = offerings,
        onPurchaseTip = { homeViewModel?.purchaseTipPackage(it) },
        onOpenDeveloperOptions = onOpenDeveloperOptions,
    )
}

@Composable
private fun InfoScreenScaffoldHost(
    props: InfoSettingsUiProps,
    homeViewModel: HomeViewModel?,
    preferenceManager: PreferenceManager?,
    analytics: AppAnalytics?,
    showPaywall: Boolean,
    showMyClubsSheet: Boolean,
    showDevScreen: Boolean,
    onDismissMyClubs: () -> Unit,
    onDismissPaywall: () -> Unit,
    onDismissDevScreen: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scrollState = rememberScrollState()
    val snackbarHostState = rememberInfoBillingSnackbarHostState(homeViewModel)
    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val isLandscape = maxHeight < 480.dp && maxWidth >= 480.dp
        val isWide = maxWidth >= 600.dp && !isLandscape
        Scaffold(
            modifier = Modifier.fillMaxSize(),
            snackbarHost = { SnackbarHost(snackbarHostState) },
            topBar = { InfoSettingsTopBar(isWide, WindowInsets.statusBars.asPaddingValues().calculateTopPadding(), onBack) },
        ) { innerPadding ->
            Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
                when {
                    isLandscape -> InfoSettingsLandscapeGrid(props = props)
                    isWide -> InfoSettingsWideLayout(props = props, scrollState = scrollState)
                    else -> InfoSettingsPortraitLayout(props = props, scrollState = scrollState)
                }
            }
        }
        InfoScreenModalHost(
            props, homeViewModel, preferenceManager, analytics, showPaywall, showMyClubsSheet,
            showDevScreen, onDismissMyClubs, onDismissPaywall, onDismissDevScreen,
        )
    }
}

@Composable
private fun InfoScreenModalHost(
    props: InfoSettingsUiProps,
    homeViewModel: HomeViewModel?,
    preferenceManager: PreferenceManager?,
    analytics: AppAnalytics?,
    showPaywall: Boolean,
    showMyClubsSheet: Boolean,
    showDevScreen: Boolean,
    onDismissMyClubs: () -> Unit,
    onDismissPaywall: () -> Unit,
    onDismissDevScreen: () -> Unit,
) {
    val favoriteClubs = homeViewModel?.favoriteClubs?.collectAsStateWithLifecycle()?.value ?: emptySet()
    val supportedClubs = homeViewModel?.supportedClubs?.collectAsStateWithLifecycle()?.value ?: emptyList()
    val customerInfo = homeViewModel?.customerInfo?.collectAsStateWithLifecycle(null)?.value
    val isBillingLoading = homeViewModel?.isBillingLoading?.collectAsStateWithLifecycle()?.value ?: false
    val isDebugPremium = preferenceManager?.isDebugPremium?.collectAsStateWithLifecycle(false)?.value ?: false
    val isForceNonPremium = preferenceManager?.isForceNonPremium?.collectAsStateWithLifecycle(false)?.value ?: false
    InfoScreenSheets(
        showMyClubsSheet, showPaywall, favoriteClubs, supportedClubs, analytics, homeViewModel,
        props.isPremium, props.profile, customerInfo, props.offerings, isBillingLoading,
        onDismissMyClubs, onDismissPaywall,
    )
    if (showDevScreen && isDeveloperModeAllowed) {
        DeveloperOptionsBottomSheet(
            isDebugPremium, { homeViewModel?.setDebugPremium(it) },
            isForceNonPremium, { homeViewModel?.setForceNonPremium(it) },
            { homeViewModel?.openAdInspector() }, onDismissDevScreen,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun InfoSettingsTopBar(
    isWide: Boolean,
    statusBarInset: androidx.compose.ui.unit.Dp,
    onBack: () -> Unit,
) {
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
}

@Composable
private fun rememberInfoBillingSnackbarHostState(homeViewModel: HomeViewModel?): SnackbarHostState {
    val hostState = remember { SnackbarHostState() }
    LaunchedEffect(homeViewModel) {
        homeViewModel?.errorMessage?.collect { msg ->
            hostState.showSnackbar(msg)
        }
    }
    return hostState
}
