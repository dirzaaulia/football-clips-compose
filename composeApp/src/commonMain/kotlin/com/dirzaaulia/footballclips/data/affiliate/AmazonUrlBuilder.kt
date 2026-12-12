package com.dirzaaulia.footballclips.data.affiliate

import com.dirzaaulia.footballclips.util.getDeviceCountryCode
import io.ktor.http.encodeURLParameter

object AmazonUrlBuilder {

    fun buildClubMerchandiseUrl(
        clubName: String,
        countryCode: String? = null,
        category: String = "jersey",
    ): String {
        val cc = (countryCode ?: runCatching { getDeviceCountryCode() }.getOrNull())?.trim()?.uppercase()
        val cleanClub = clubName.trim().ifBlank { "Football Club" }
        if (AffiliateConfiguration.isIndonesia(cc)) {
            val encodedOrigin = "https://shopee.co.id/search?keyword=${"$cleanClub $category original".trim().encodeURLParameter()}".encodeURLParameter()
            val subId = "fc_${cleanClub.lowercase().replace(Regex("[^a-z0-9]+"), "_").trim('_').take(32).ifBlank { "matchday" }}"
            return "https://s.shopee.co.id/an_redir?origin_link=$encodedOrigin&affiliate_id=${AffiliateConfiguration.SHOPEE_ID_AFFILIATE_ID}&sub_id=$subId"
        }
        AffiliateConfiguration.resolveSeaShopeeDomain(cc)?.let { shopeeHost ->
            val query = "$cleanClub official $category".trim().encodeURLParameter()
            return "https://$shopeeHost/search?keyword=$query"
        }
        val marketplace = AffiliateConfiguration.resolveMarketplace(cc)
        val query = "$cleanClub official $category".trim()
        val encodedQuery = query.encodeURLParameter()
        return "https://www.$marketplace/s?k=$encodedQuery&tag=${AffiliateConfiguration.AMAZON_ASSOCIATE_TAG}"
    }

    fun buildMatchDaySearchUrl(
        homeClub: String,
        awayClub: String,
        countryCode: String? = null,
    ): String {
        val cc = countryCode ?: runCatching { getDeviceCountryCode() }.getOrNull()
        val marketplace = AffiliateConfiguration.resolveMarketplace(cc)
        val query = "$homeClub vs $awayClub matchday scarf jersey".trim()
        val encodedQuery = query.encodeURLParameter()
        return "https://www.$marketplace/s?k=$encodedQuery&tag=${AffiliateConfiguration.AMAZON_ASSOCIATE_TAG}"
    }

    fun buildCompetitionBallUrl(
        competitionName: String,
        countryCode: String? = null,
    ): String {
        val cc = countryCode ?: runCatching { getDeviceCountryCode() }.getOrNull()
        val marketplace = AffiliateConfiguration.resolveMarketplace(cc)
        val query = "$competitionName official match ball".trim()
        val encodedQuery = query.encodeURLParameter()
        return "https://www.$marketplace/s?k=$encodedQuery&tag=${AffiliateConfiguration.AMAZON_ASSOCIATE_TAG}"
    }

    fun buildStreamingDeviceUrl(countryCode: String? = null): String {
        val cc = countryCode ?: runCatching { getDeviceCountryCode() }.getOrNull()
        val marketplace = AffiliateConfiguration.resolveMarketplace(cc)
        val query = "Fire TV Stick 4K streaming device".trim()
        val encodedQuery = query.encodeURLParameter()
        return "https://www.$marketplace/s?k=$encodedQuery&tag=${AffiliateConfiguration.AMAZON_ASSOCIATE_TAG}"
    }
}
