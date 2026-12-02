package com.dirzaaulia.footballclips.ui.shorts

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.billing.BillingManager
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.repository.ProfilesRepository
import com.dirzaaulia.footballclips.data.repository.ShortsRepository
import com.dirzaaulia.footballclips.domain.model.FootballShort
import com.dirzaaulia.footballclips.domain.usecase.LoadShortsFeedUseCase
import com.dirzaaulia.footballclips.domain.usecase.ResolvePremiumStateUseCase
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class ShortsViewModel(
    private val repository: ShortsRepository,
    private val billingManager: BillingManager,
    private val preferenceManager: PreferenceManager? = null,
    private val profilesRepository: ProfilesRepository? = null,
    internal val appAnalytics: AppAnalytics? = null,
    internal val loadShortsFeed: LoadShortsFeedUseCase = LoadShortsFeedUseCase(repository),
    private val resolvePremiumState: ResolvePremiumStateUseCase = ResolvePremiumStateUseCase(),
) : ViewModel() {

    internal val _uiState = MutableStateFlow<ShortsUiState>(ShortsUiState.Loading)
    val uiState: StateFlow<ShortsUiState> = _uiState.asStateFlow()

    private val _effects = Channel<ShortsUiEffect>(Channel.BUFFERED)
    val effects = _effects.receiveAsFlow()

    internal var currentOffset = 0
    internal var isLoadingMore = false
    internal var hasMoreData = true
    internal val cachedShorts = mutableListOf<FootballShort>()

    val isAdsRemoved: StateFlow<Boolean> = if (preferenceManager != null) {
        combine(
            billingManager.isPremium,
            preferenceManager.isAdsRemoved,
            preferenceManager.isDebugPremium,
            preferenceManager.isForceNonPremium,
            profilesRepository?.profile ?: flowOf(null),
        ) { premium, removed, debugPremium, forceFree, profile ->
            val effectivePremium = resolvePremiumState(premium, null, profile, debugPremium, forceFree)
            resolvePremiumState.isAdsRemoved(removed, effectivePremium, forceFree)
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), false)
    } else {
        billingManager.isPremium.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), false)
    }

    init {
        loadShorts()
        observeAdsRemoved()
    }

    private fun observeAdsRemoved() = viewModelScope.launch {
        isAdsRemoved.collectLatest { removed ->
            val curr = _uiState.value as? ShortsUiState.Success ?: return@collectLatest
            val raw = curr.items.filterIsInstance<ShortsFeedItem.Video>().map { it.short }
            _uiState.value = curr.copy(items = buildShortsFeedItems(raw, removed))
        }
    }

    fun onAction(action: ShortsUiAction) {
        when (action) {
            is ShortsUiAction.OnPageChanged -> updatePageIndex(action.pageIndex)
            is ShortsUiAction.TogglePlayPause -> updateSuccess { it.copy(isPlaying = !it.isPlaying) }
            is ShortsUiAction.ToggleMute -> updateSuccess { it.copy(isMuted = !it.isMuted) }
            is ShortsUiAction.OnAutoMuted -> updateSuccess { it.copy(isMuted = true) }
            is ShortsUiAction.LikeShort -> handleLike()
            is ShortsUiAction.SelectCategory -> loadShorts(action.category)
            is ShortsUiAction.Retry -> loadShorts()
            is ShortsUiAction.LoadMore -> loadMoreShorts()
            is ShortsUiAction.OnAdFailed -> updateSuccess { it.copy(items = filterOutFailedAd(it.items, action.adIndex)) }
        }
    }

    private fun loadShorts(category: String? = null) = viewModelScope.launch {
        _uiState.value = ShortsUiState.Loading
        currentOffset = 0
        hasMoreData = true
        cachedShorts.clear()
        when (val res = loadShortsFeed(category = category, limit = 20, offset = 0)) {
            is NetworkResult.Success -> {
                cachedShorts.addAll(res.data)
                currentOffset = res.data.size
                hasMoreData = res.data.size >= 20
                val items = buildShortsFeedItems(res.data, isAdsRemoved.value)
                _uiState.value = ShortsUiState.Success(items = items, selectedCategory = category)
            }
            is NetworkResult.Error -> _uiState.value = ShortsUiState.Error(res.message)
            is NetworkResult.Exception -> _uiState.value = ShortsUiState.Error(res.e.message ?: "Failed")
        }
    }

    private fun handleLike() = viewModelScope.launch {
        _effects.send(ShortsUiEffect.ShowToast("Added to liked shorts!"))
    }

    internal inline fun updateSuccess(transform: (ShortsUiState.Success) -> ShortsUiState.Success) {
        (_uiState.value as? ShortsUiState.Success)?.let { _uiState.value = transform(it) }
    }

    fun openYouTubeOutlink(videoId: String) = viewModelScope.launch {
        appAnalytics?.trackWatchOnYouTube(videoId)
        _effects.send(ShortsUiEffect.OpenExternalYouTube("https://youtube.com/shorts/$videoId"))
    }
}
