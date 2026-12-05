package com.dirzaaulia.footballclips.ui.score

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.billing.BillingManager
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.repository.OracleVmRepository
import com.dirzaaulia.footballclips.data.repository.ProfilesRepository
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class StandingsViewModel(
    internal val oracleVmRepository: OracleVmRepository,
    private val preferenceManager: PreferenceManager,
    private val billingManager: BillingManager,
    private val profilesRepository: ProfilesRepository,
) : ViewModel() {

    val competitions: StateFlow<List<BigLeague>> = oracleVmRepository.competitions
    val supportedClubs = oracleVmRepository.supportedClubs

    internal val _standingsState = MutableStateFlow<StandingsState>(StandingsState.Loading)
    val standingsState: StateFlow<StandingsState> = _standingsState.asStateFlow()

    internal val _selectedCompetitionId = MutableStateFlow<String?>("PL")
    val selectedCompetitionId: StateFlow<String?> = _selectedCompetitionId.asStateFlow()

    private val _showMyClubsSheet = MutableStateFlow(false)
    val showMyClubsSheet: StateFlow<Boolean> = _showMyClubsSheet.asStateFlow()
    fun setMyClubsSheetVisible(visible: Boolean) { _showMyClubsSheet.value = visible }

    val favoriteClubs: StateFlow<Set<String>> = preferenceManager.favoriteClubs
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())

    val selectedSeason: StateFlow<Int> = preferenceManager.selectedSeason
        .stateIn(viewModelScope, SharingStarted.Eagerly, 2026)

    val isPremium: StateFlow<Boolean> = combine(
        billingManager.isPremium,
        profilesRepository.profile,
        preferenceManager.isDebugPremium,
        preferenceManager.isForceNonPremium,
    ) { premium, profile, debugPremium, forceNonPremium ->
        if (forceNonPremium) false else debugPremium || premium || profile?.isPremium == true
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), false)

    val isAdsRemoved: StateFlow<Boolean> = combine(
        preferenceManager.isAdsRemoved,
        isPremium,
        preferenceManager.isForceNonPremium,
    ) { local, premium, forceNonPremium ->
        if (forceNonPremium) false else local || premium
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), false)

    fun selectCompetition(competitionId: String?) {
        val next = competitionId ?: "PL"
        if (_selectedCompetitionId.value == next) return
        _selectedCompetitionId.value = next
        getStandings(next)
    }

    fun setSeason(season: Int) {
        if (selectedSeason.value == season) return
        viewModelScope.launch { preferenceManager.setSelectedSeason(season) }
    }

    fun toggleFavoriteClub(clubId: String) = viewModelScope.launch {
        if (!favoriteClubs.value.contains(clubId) && !isAdsRemoved.value && favoriteClubs.value.size >= 3) return@launch
        preferenceManager.toggleFavoriteClub(clubId)
    }

    internal var standingsJob: Job? = null

    init {
        viewModelScope.launch {
            oracleVmRepository.refreshCompetitions()
            oracleVmRepository.refreshClubs()
        }
        viewModelScope.launch {
            preferenceManager.selectedSeason
                .distinctUntilChanged()
                .collectLatest { season ->
                    getStandings(season = season)
                }
        }
    }
}
