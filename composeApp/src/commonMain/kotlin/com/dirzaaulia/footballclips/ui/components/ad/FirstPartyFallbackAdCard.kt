package com.dirzaaulia.footballclips.ui.components.ad

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.dirzaaulia.footballclips.data.affiliate.AffiliateConfiguration
import com.dirzaaulia.footballclips.data.affiliate.AffiliateOfferDto
import com.dirzaaulia.footballclips.data.affiliate.AffiliateOfferRepository
import com.dirzaaulia.footballclips.data.affiliate.AffiliateSlotSequence
import com.dirzaaulia.footballclips.data.affiliate.AmazonUrlBuilder
import com.dirzaaulia.footballclips.data.affiliate.HouseSlot
import com.dirzaaulia.footballclips.data.affiliate.PriorityAffiliateClub
import com.dirzaaulia.footballclips.data.affiliate.resolveHouseSlot
import com.dirzaaulia.footballclips.data.affiliate.resolvePriorityAffiliateClub
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.data.repository.OracleVmRepository
import com.dirzaaulia.footballclips.ui.components.affiliate.ClubJerseyArtwork
import com.dirzaaulia.footballclips.ui.components.affiliate.StadiumGlowBackdrop
import com.dirzaaulia.footballclips.ui.components.affiliate.resolveClubKitColors
import com.dirzaaulia.footballclips.ui.theme.AppBrand
import com.dirzaaulia.footballclips.ui.theme.LocalThemeIsDark
import com.dirzaaulia.footballclips.ui.theme.VoltLime
import com.dirzaaulia.footballclips.ui.theme.VoltLimeDarkText
import com.dirzaaulia.footballclips.util.getDeviceCountryCode
import com.dirzaaulia.footballclips.util.toProxyUrl
import kotlinx.coroutines.flow.MutableStateFlow
import org.koin.core.context.GlobalContext

@Composable
fun FirstPartyFallbackAdCard(
    club: String? = null,
    competition: String? = null,
    slotSeed: Int? = null,
    isMyClubPreview: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val uriHandler = LocalUriHandler.current
    val repo = remember { GlobalContext.getOrNull()?.runCatching { get<AffiliateOfferRepository>() }?.getOrNull() }
    val prefs = remember { GlobalContext.getOrNull()?.runCatching { get<PreferenceManager>() }?.getOrNull() }
    val vmRepo = remember { GlobalContext.getOrNull()?.runCatching { get<OracleVmRepository>() }?.getOrNull() }
    val isMerchandiseEnabled by (prefs?.isMerchandiseEnabled ?: remember { MutableStateFlow(true) }).collectAsState(initial = true)
    val favoriteClubIds by (prefs?.favoriteClubs ?: remember { MutableStateFlow(emptySet()) }).collectAsState(initial = emptySet())
    val supportedClubs by (vmRepo?.supportedClubs ?: remember { MutableStateFlow(emptyList()) }).collectAsState(initial = emptyList())

    val effectiveSeed = rememberSaveable(slotSeed) { slotSeed ?: AffiliateSlotSequence.nextSlotSeed() }
    val slot = remember(club, favoriteClubIds, supportedClubs, effectiveSeed, isMyClubPreview) {
        val resolved = if (club.isNullOrBlank()) {
            resolveHouseSlot(favoriteClubIds, supportedClubs, effectiveSeed)
        } else {
            HouseSlot(resolvePriorityAffiliateClub(club, favoriteClubIds, supportedClubs, effectiveSeed), isProPromo = false)
        }
        if (isMyClubPreview) resolved.copy(club = resolved.club.copy(isMyClub = true)) else resolved
    }
    val priorityClub = slot.club
    val showPro = !isMerchandiseEnabled || slot.isProPromo
    val initialOffer = remember(priorityClub, showPro) {
        buildFallbackInitialOffer(priorityClub = priorityClub, optOut = showPro)
    }
    val offer by produceState(initialValue = initialOffer, priorityClub, competition, showPro) {
        value = repo?.getOffer(club = priorityClub.name, comp = competition, optOut = showPro) ?: initialOffer
    }
    FallbackImmersiveSurface(
        priorityClub = priorityClub,
        offer = offer,
        isOptOut = showPro,
        onOpen = { uriHandler.openUri(offer.destinationUrl) },
        modifier = modifier,
    )
}

@Composable
private fun FallbackImmersiveSurface(
    priorityClub: PriorityAffiliateClub,
    offer: AffiliateOfferDto,
    isOptOut: Boolean,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val isDark = LocalThemeIsDark.current
    val kit = remember(priorityClub.name) { resolveClubKitColors(priorityClub.name) }
    val accent = if (isDark) VoltLime else MaterialTheme.colorScheme.primary
    val onAccent = if (isDark) VoltLimeDarkText else MaterialTheme.colorScheme.onPrimary
    Surface(
        onClick = onOpen,
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, kit.body.copy(alpha = if (isDark) 0.55f else 0.35f)),
        modifier = modifier.fillMaxWidth().height(IntrinsicSize.Min).heightIn(min = 124.dp).minimumInteractiveComponentSize(),
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            StadiumGlowBackdrop(kit = kit, isDark = isDark, modifier = Modifier.matchParentSize())
            Column(
                modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.SpaceBetween,
            ) {
                FallbackHeroRow(priorityClub, offer, isOptOut, accent, onAccent)
                Text(offer.disclosure, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

@Composable
private fun FallbackHeroRow(
    priorityClub: PriorityAffiliateClub,
    offer: AffiliateOfferDto,
    isOptOut: Boolean,
    accentColor: Color,
    onAccentColor: Color,
) {
    val badgeLabel = when {
        isOptOut -> "PRO ACCESS"
        priorityClub.isMyClub -> "MY CLUB DROP"
        else -> "MATCHDAY KIT"
    }
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        FloatingKitVisual(clubName = priorityClub.name, imageUrl = offer.imageUrl.ifBlank { priorityClub.crestUrl })
        FallbackHeroTextColumn(
            badgeLabel = badgeLabel,
            title = if (isOptOut) offer.title else "${priorityClub.name} 26/27 Kit",
            subtitle = offer.subtitle,
            accentColor = accentColor,
            modifier = Modifier.weight(1f),
        )
        FallbackHeroCtaPill(offer.cta, accentColor, onAccentColor)
    }
}

@Composable
private fun FallbackHeroTextColumn(
    badgeLabel: String,
    title: String,
    subtitle: String,
    accentColor: Color,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Surface(shape = RoundedCornerShape(999.dp), color = accentColor.copy(alpha = 0.16f)) {
            Text(badgeLabel, color = accentColor, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1, softWrap = false, modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp))
        }
        Text(title, color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, fontWeight = FontWeight.Black, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(subtitle, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun FallbackHeroCtaPill(cta: String, accentColor: Color, onAccentColor: Color) {
    Surface(shape = RoundedCornerShape(999.dp), color = accentColor, modifier = Modifier.minimumInteractiveComponentSize()) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.Default.ShoppingBag, contentDescription = null, tint = onAccentColor, modifier = Modifier.size(14.dp))
            Text(cta, color = onAccentColor, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
        }
    }
}

@Composable
private fun FloatingKitVisual(
    clubName: String,
    imageUrl: String?,
) {
    Box(modifier = Modifier.size(66.dp), contentAlignment = Alignment.Center) {
        ClubJerseyArtwork(clubName = clubName, compact = true, tiltDegrees = -6f, modifier = Modifier.size(62.dp))
        if (!imageUrl.isNullOrBlank()) {
            AsyncImage(
                model = imageUrl.toProxyUrl(),
                contentDescription = "$clubName kit",
                modifier = Modifier.fillMaxSize().padding(4.dp),
                contentScale = ContentScale.Fit,
            )
        }
    }
}

private fun buildFallbackInitialOffer(
    priorityClub: PriorityAffiliateClub,
    optOut: Boolean,
): AffiliateOfferDto {
    val cc = runCatching { getDeviceCountryCode() }.getOrNull()?.uppercase() ?: "US"
    if (optOut) {
        return AffiliateOfferDto(
            network = "house_pro",
            title = AppBrand.PRO_NAME,
            subtitle = "Ad-free viewing & club alerts",
            cta = "Go Pro",
            destinationUrl = "https://fc.dirzaaulia.com/settings",
            disclosure = AppBrand.PRO_NAME,
            isSponsored = false,
            countryCode = cc,
        )
    }
    val isId = AffiliateConfiguration.isIndonesia(cc)
    return AffiliateOfferDto(
        title = "${priorityClub.name} 26/27 Kit",
        subtitle = if (isId) "Shopee • Official Store" else "Authentic Matchday Kit",
        cta = if (isId) "Shopee" else "Shop Gear",
        destinationUrl = AmazonUrlBuilder.buildClubMerchandiseUrl(clubName = priorityClub.name, countryCode = cc),
        imageUrl = AffiliateConfiguration.resolveClubJerseyImageUrl(priorityClub.name, priorityClub.crestUrl),
        disclosure = if (isId) AppBrand.AFFILIATE_SUPPORT_DISCLOSURE else AffiliateConfiguration.AFFILIATE_DISCLOSURE,
        countryCode = cc,
    )
}
