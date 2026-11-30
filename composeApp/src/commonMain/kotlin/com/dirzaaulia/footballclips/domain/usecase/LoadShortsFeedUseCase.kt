package com.dirzaaulia.footballclips.domain.usecase

import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.repository.ShortsRepository
import com.dirzaaulia.footballclips.domain.model.FootballShort

class LoadShortsFeedUseCase(
    private val repository: ShortsRepository,
) {
    suspend operator fun invoke(
        category: String? = null,
        limit: Int = 20,
        offset: Int = 0,
    ): NetworkResult<List<FootballShort>> = repository.getShorts(
        category = category,
        limit = limit,
        offset = offset,
    )
}
