package com.dirzaaulia.footballclips.data.affiliate

import com.dirzaaulia.footballclips.data.cache.InMemorySwrCache
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.ui.theme.AppBrand
import com.dirzaaulia.footballclips.util.getDeviceCountryCode
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.get
import io.ktor.http.encodeURLParameter
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class AffiliateOfferDto(
    val network: String = "amazon",
    val title: String = "Official Matchday Club Gear",
    val subtitle: String = "Authentic kits, scarves & collectibles via partner store",
    val cta: String = "Shop Club Gear",
    @SerialName("destination_url") val destinationUrl: String = "",
    @SerialName("image_url") val imageUrl: String = "",
    val disclosure: String = AffiliateConfiguration.AFFILIATE_DISCLOSURE,
    @SerialName("is_sponsored") val isSponsored: Boolean = true,
    @SerialName("country_code") val countryCode: String = "US",
)

@Serializable
data class AffiliateFeedDto(
    @SerialName("country_code") val countryCode: String = "US",
    val source: String = "autopilot_feed",
    val offers: List<AffiliateOfferDto> = emptyList(),
)

interface AffiliateOfferRepository {
    suspend fun getOffer(
        countryCode: String? = null,
        club: String? = null,
        comp: String? = null,
        optOut: Boolean = false,
    ): AffiliateOfferDto

    suspend fun getFeed(
        countryCode: String? = null,
        clubs: List<String> = emptyList(),
        comps: List<String> = emptyList(),
        optOut: Boolean = false,
    ): List<AffiliateOfferDto>
}

class AffiliateOfferRepositoryImpl(
    private val client: HttpClient,
    private val apiBaseUrl: String = DatabaseConstants.API_GATEWAY_URL,
) : AffiliateOfferRepository {

    private val json = Json { ignoreUnknownKeys = true }
    private val cache = InMemorySwrCache<String, AffiliateOfferDto>(ttlMillis = 600_000L)
    private val feedCache = InMemorySwrCache<String, List<AffiliateOfferDto>>(ttlMillis = 600_000L)

    override suspend fun getOffer(
        countryCode: String?,
        club: String?,
        comp: String?,
        optOut: Boolean,
    ): AffiliateOfferDto {
        val cc = resolveCountry(countryCode)
        val key = "${cc}_${club.orEmpty()}_${comp.orEmpty()}_$optOut"
        cache.get(key)?.let { return it }

        val url = buildOfferUrl(cc, club, comp, optOut)
        return try {
            val raw: String = client.get(url).body()
            val parsed = json.decodeFromString(AffiliateOfferDto.serializer(), raw)
            val resolved = if (parsed.destinationUrl.isBlank()) buildFallbackOffer(cc, club, optOut) else parsed
            cache.put(key, resolved)
            resolved
        } catch (_: Exception) {
            cache.getStale(key) ?: buildFallbackOffer(cc, club, optOut)
        }
    }

    override suspend fun getFeed(
        countryCode: String?,
        clubs: List<String>,
        comps: List<String>,
        optOut: Boolean,
    ): List<AffiliateOfferDto> {
        val cc = resolveCountry(countryCode)
        val key = "feed_${cc}_${clubs.joinToString(",")}_${comps.joinToString(",")}_$optOut"
        feedCache.get(key)?.let { return it }

        val url = buildFeedUrl(cc, clubs, comps, optOut)
        return try {
            val raw: String = client.get(url).body()
            val parsed = json.decodeFromString(AffiliateFeedDto.serializer(), raw)
            val offers = parsed.offers.ifEmpty { listOf(buildFallbackOffer(cc, clubs.firstOrNull(), optOut)) }
            feedCache.put(key, offers)
            offers
        } catch (_: Exception) {
            feedCache.getStale(key) ?: listOf(buildFallbackOffer(cc, clubs.firstOrNull(), optOut))
        }
    }

    private fun resolveCountry(countryCode: String?): String =
        (countryCode ?: runCatching { getDeviceCountryCode() }.getOrNull())
            ?.uppercase()
            ?.ifBlank { "US" }
            ?: "US"

    private fun buildFeedUrl(cc: String, clubs: List<String>, comps: List<String>, optOut: Boolean): String {
        val params = buildList {
            add("country=${cc.encodeURLParameter()}")
            if (clubs.isNotEmpty()) add("clubs=${clubs.take(4).joinToString(",").encodeURLParameter()}")
            if (comps.isNotEmpty()) add("comps=${comps.take(2).joinToString(",").encodeURLParameter()}")
            add("opt_out=$optOut")
        }
        return "${apiBaseUrl.trimEnd('/')}/v1/affiliate/feed?${params.joinToString("&")}"
    }

    private fun buildOfferUrl(cc: String, club: String?, comp: String?, optOut: Boolean): String {
        val params = buildList {
            add("country=${cc.encodeURLParameter()}")
            club?.takeIf { it.isNotBlank() }?.let { add("club=${it.encodeURLParameter()}") }
            comp?.takeIf { it.isNotBlank() }?.let { add("comp=${it.encodeURLParameter()}") }
            add("opt_out=$optOut")
        }
        return "${apiBaseUrl.trimEnd('/')}/v1/affiliate/offer?${params.joinToString("&")}"
    }

    private fun buildFallbackOffer(cc: String, club: String?, optOut: Boolean): AffiliateOfferDto {
        val isSeaRegion = AffiliateConfiguration.isIndonesia(cc) ||
            AffiliateConfiguration.resolveSeaShopeeDomain(cc) != null
        if (optOut || isSeaRegion) {
            return AffiliateOfferDto(
                network = "house_pro",
                title = AppBrand.PRO_NAME,
                subtitle = "Ad-free viewing, tactical stats & club alerts",
                cta = "Go Pro",
                destinationUrl = "https://fc.dirzaaulia.com/settings",
                disclosure = AppBrand.PRO_NAME,
                isSponsored = false,
                countryCode = cc,
            )
        }
        val label = club?.takeIf { it.isNotBlank() } ?: "Football Club"
        val destUrl = AmazonUrlBuilder.buildClubMerchandiseUrl(clubName = label, countryCode = cc)
        return AffiliateOfferDto(
            network = "amazon",
            title = "$label Matchday Gear",
            subtitle = "Jerseys, scarves & collectibles from regional store",
            cta = "Shop Gear",
            destinationUrl = destUrl,
            disclosure = AffiliateConfiguration.AFFILIATE_DISCLOSURE,
            isSponsored = true,
            countryCode = cc,
        )
    }
}
