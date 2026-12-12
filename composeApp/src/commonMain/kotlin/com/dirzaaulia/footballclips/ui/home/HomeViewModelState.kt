package com.dirzaaulia.footballclips.ui.home

import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.launch

internal fun HomeViewModel.observeProfileForBilling() {
    viewModelScope.launch {
        profilesRepository.profile.collectLatest { profile ->
            currentProfile = profile
            _isVerifyingAuth.value = false
            if (profile != null) {
                billingManager.identify(profile.id)
            } else {
                billingManager.logOut()
            }
        }
    }

    viewModelScope.launch {
        var lastSyncedKey: String? = null
        combine(
            profilesRepository.profile,
            billingManager.customerInfo,
        ) { profile, customerInfo ->
            Pair(profile, customerInfo)
        }.collectLatest { (profile, customerInfo) ->
            if (profile != null && customerInfo != null) {
                if (!customerInfo.isAnonymous && customerInfo.userId == profile.id) {
                    val syncKey = "${profile.id}:${customerInfo.isActive}"
                    if (customerInfo.isActive && !profile.isPremium && lastSyncedKey != syncKey) {
                        lastSyncedKey = syncKey
                        profilesRepository.updatePremiumStatus(true)
                    } else if (!customerInfo.isActive && !profile.isPremium) {
                        preferenceManager.setAdsRemoved(false)
                    }
                }
            }
        }
    }
}

internal fun HomeViewModel.observeAdsRemoved() {
    viewModelScope.launch {
        isAdsRemoved.collectLatest { removed ->
            if (_uiState.value is HomeState.Success && oracleMatches.isNotEmpty()) updateUiState(removed = removed)
        }
    }
}

internal fun HomeViewModel.observeBillingErrors() {
    merge(billingManager.errorEvent, billingManager.messageEvent)
        .onEach { message ->
            _billingStatusMessage.value = message
            _errorMessage.emit(message)
        }
        .launchIn(viewModelScope)
}

internal fun HomeViewModel.updateUiState(removed: Boolean? = null) {
    viewModelScope.launch(Dispatchers.Default) {
        val (items, itemCount) = buildHomeUiItems(
            oracleMatches = oracleMatches,
            searchQuery = searchQuery,
            selectedLeagues = selectedLeagues,
        )
        val builtItems = buildListWithAds(items, removed ?: isAdsRemoved.value)
        _uiState.value = HomeState.Success(
            items = builtItems,
            isAdsRemoved = removed ?: isAdsRemoved.value,
            canLoadMore = hasMoreOracle,
        )
        _filterState.value = extractAllFilters(
            oracleMatches = oracleMatches,
            competitions = competitions.value,
            searchQuery = searchQuery,
            selectedLeagues = selectedLeagues,
            totalMatchesLoaded = itemCount,
        )
    }
}

fun HomeViewModel.setDebugPremium(isPremium: Boolean) {
    viewModelScope.launch { preferenceManager.setDebugPremium(isPremium) }
}

fun HomeViewModel.setDarkMode(isDark: Boolean) {
    viewModelScope.launch { preferenceManager.setDarkMode(isDark) }
}

fun HomeViewModel.toggleSpoilerFreeMode() {
    viewModelScope.launch { preferenceManager.setSpoilerFreeMode(!isSpoilerFreeMode.value) }
}

fun HomeViewModel.setSpoilerFreePreference(v: Boolean) {
    viewModelScope.launch { preferenceManager.setSpoilerFreeConfigured(true, v) }
}

fun HomeViewModel.setForceNonPremium(isForce: Boolean) {
    viewModelScope.launch { preferenceManager.setForceNonPremium(isForce) }
}

fun HomeViewModel.toggleFavoriteClub(clubId: String) {
    val isFollowing = favoriteClubs.value.contains(clubId)
    if (!isFollowing && !isPremium.value && favoriteClubs.value.size >= 3) {
        viewModelScope.launch {
            _errorMessage.emit("Free plan allows up to 3 favorite clubs. Upgrade to Pro for unlimited clubs.")
        }
        return
    }
    val clubName = supportedClubs.value.find { it.id == clubId }?.name ?: clubId
    appAnalytics.trackClubFavorite(
        clubId = clubId,
        clubName = clubName,
        action = if (isFollowing) "remove" else "add",
    )
    viewModelScope.launch { preferenceManager.toggleFavoriteClub(clubId) }
}

fun HomeViewModel.setFavoriteClubs(clubs: Set<String>) {
    clubs.forEach { clubId ->
        val clubName = supportedClubs.value.find { it.id == clubId }?.name ?: clubId
        appAnalytics.trackClubFavorite(
            clubId = clubId,
            clubName = clubName,
            action = "add",
        )
    }
    viewModelScope.launch { preferenceManager.setFavoriteClubs(clubs) }
}

fun HomeViewModel.setMerchandiseEnabled(enabled: Boolean) {
    viewModelScope.launch { preferenceManager.setMerchandiseEnabled(enabled) }
}

fun HomeViewModel.setVerifyingAuth(verifying: Boolean) {
    _isVerifyingAuth.value = verifying
}

fun HomeViewModel.onSignInSuccess() {
    viewModelScope.launch {
        profilesRepository.refreshProfile()
        currentProfile?.id?.let { uid ->
            billingManager.identify(uid)
            billingManager.syncPurchases()
        }
    }
}
