package com.dirzaaulia.footballclips.ui.components.ad

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.affiliate.AffiliateConfiguration
import com.dirzaaulia.footballclips.data.affiliate.AffiliateOfferDto
import com.dirzaaulia.footballclips.data.affiliate.AffiliateOfferRepository
import com.dirzaaulia.footballclips.data.affiliate.AmazonUrlBuilder
import com.dirzaaulia.footballclips.ui.theme.VoltLime
import com.dirzaaulia.footballclips.ui.theme.VoltLimeDarkText
import com.dirzaaulia.footballclips.util.getDeviceCountryCode
import org.koin.core.context.GlobalContext

@Composable
fun FirstPartyFallbackAdCard(
    club: String? = null,
    competition: String? = null,
    modifier: Modifier = Modifier,
) {
    val uriHandler = LocalUriHandler.current
    val repo = remember {
        GlobalContext.getOrNull()?.runCatching { get<AffiliateOfferRepository>() }?.getOrNull()
    }
    val initialOffer = remember(club) {
        val cc = runCatching { getDeviceCountryCode() }.getOrNull()?.uppercase() ?: "US"
        val label = club?.takeIf { it.isNotBlank() } ?: "Football Club"
        AffiliateOfferDto(
            title = "$label Matchday Gear",
            subtitle = if (AffiliateConfiguration.isIndonesia(cc)) "Tokopedia Official Store • Indonesia" else "Authentic kits, scarves & matchday gear",
            cta = if (AffiliateConfiguration.isIndonesia(cc)) "Shop Tokopedia" else "Shop Gear",
            destinationUrl = AmazonUrlBuilder.buildClubMerchandiseUrl(clubName = label, countryCode = cc),
            disclosure = if (AffiliateConfiguration.isIndonesia(cc)) "Affiliate partner link supporting FootballClips." else AffiliateConfiguration.AFFILIATE_DISCLOSURE,
            countryCode = cc,
        )
    }
    val offer by produceState(initialValue = initialOffer, club, competition) {
        if (repo != null) {
            value = repo.getOffer(club = club, comp = competition)
        }
    }

    Surface(
        onClick = { uriHandler.openUri(offer.destinationUrl) },
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, VoltLime.copy(alpha = 0.35f)),
        modifier = modifier.fillMaxSize().minimumInteractiveComponentSize(),
    ) {
        Column(
            modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            FallbackAdHeaderRow(ctaLabel = offer.cta, title = offer.title, subtitle = offer.subtitle)
            Text(
                text = offer.disclosure,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 9.sp,
                lineHeight = 12.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun FallbackAdHeaderRow(
    ctaLabel: String,
    title: String,
    subtitle: String,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = "SPONSORED PARTNER",
                color = VoltLime,
                fontSize = 9.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.7.sp,
            )
            Text(
                text = title,
                color = MaterialTheme.colorScheme.onSurface,
                fontSize = 13.sp,
                fontWeight = FontWeight.ExtraBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = subtitle,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = VoltLime,
            modifier = Modifier.minimumInteractiveComponentSize(),
        ) {
            Text(
                text = ctaLabel,
                color = VoltLimeDarkText,
                fontSize = 11.sp,
                fontWeight = FontWeight.ExtraBold,
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
            )
        }
    }
}
