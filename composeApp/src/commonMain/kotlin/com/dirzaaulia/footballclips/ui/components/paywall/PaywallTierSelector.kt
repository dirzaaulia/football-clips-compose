package com.dirzaaulia.footballclips.ui.components.paywall

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.components.common.ExpressiveLoadingIndicator
import com.dirzaaulia.footballclips.ui.theme.VoltLime
import com.dirzaaulia.footballclips.ui.theme.VoltLimeDarkText

@Composable
internal fun PaywallPurchaseActions(
    displayInfo: OfferingDisplayInfo?,
    offeringsError: String?,
    billingStatusMessage: String? = null,
    onPurchaseClick: (Any) -> Unit,
    onRestoreClick: () -> Unit,
    onRetryOfferings: () -> Unit,
) {
    var selectedDisclosure by remember(displayInfo?.packages) {
        mutableStateOf("One-time lifetime unlock on Google Play. No recurring charge.")
    }
    Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        when {
            displayInfo != null -> PaywallPackagesActionBlock(
                displayInfo = displayInfo,
                onDisclosureChange = { selectedDisclosure = it },
                onPurchaseClick = onPurchaseClick,
            )
            offeringsError != null -> PaywallOfferingsErrorBlock(
                offeringsError = offeringsError,
                onRetryOfferings = onRetryOfferings,
            )
            else -> ExpressiveLoadingIndicator(modifier = Modifier.fillMaxWidth().height(48.dp))
        }
        PaywallBillingStatusBanner(billingStatusMessage)
        Spacer(modifier = Modifier.height(6.dp))
        TextButton(onClick = onRestoreClick) {
            Text(text = "Restore Purchases", color = MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = FontWeight.SemiBold)
        }
        PaywallLegalDisclosureFooter(
            disclosure = if (displayInfo != null) selectedDisclosure else "Managed securely via Google Play Billing.",
        )
    }
}

@Composable
private fun PaywallPackagesActionBlock(
    displayInfo: OfferingDisplayInfo,
    onDisclosureChange: (String) -> Unit,
    onPurchaseClick: (Any) -> Unit,
) {
    var selectedPkgId by remember(displayInfo.packages) {
        mutableStateOf(
            displayInfo.packages.firstOrNull { it.rcPackage == displayInfo.rcPackage }?.id
                ?: displayInfo.packages.firstOrNull()?.id
                ?: "",
        )
    }
    val selectedOption = displayInfo.packages.firstOrNull { it.id == selectedPkgId }
    val disclosure = selectedOption?.billingDisclosure
        ?: "One-time lifetime unlock on Google Play. No recurring charge."
    LaunchedEffect(disclosure) { onDisclosureChange(disclosure) }
    PaywallTierSelector(
        packages = displayInfo.packages,
        selectedId = selectedPkgId,
        onSelect = { selectedPkgId = it.id },
        modifier = Modifier.padding(bottom = 12.dp),
    )
    val ctaPrice = selectedOption?.price ?: displayInfo.price
    val ctaPkg = selectedOption?.rcPackage ?: displayInfo.rcPackage
    Button(
        onClick = { onPurchaseClick(ctaPkg) },
        modifier = Modifier.fillMaxWidth().height(52.dp),
        colors = ButtonDefaults.buttonColors(containerColor = VoltLime, contentColor = VoltLimeDarkText),
        shape = RoundedCornerShape(12.dp),
    ) {
        Text(text = "Upgrade for $ctaPrice", fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
    }
}

@Composable
private fun PaywallOfferingsErrorBlock(
    offeringsError: String,
    onRetryOfferings: () -> Unit,
) {
    Text(
        text = "Unable to load Play Store packages: $offeringsError",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.error,
        textAlign = TextAlign.Center,
    )
    Spacer(modifier = Modifier.height(10.dp))
    OutlinedButton(onClick = onRetryOfferings, shape = RoundedCornerShape(12.dp)) {
        Text(text = "Retry Loading Packages", fontWeight = FontWeight.Bold)
    }
}

@Composable
internal fun PaywallTierSelector(
    packages: List<OfferingPackageOption>,
    selectedId: String,
    onSelect: (OfferingPackageOption) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (packages.size <= 1) return
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        packages.forEach { option ->
            val selected = option.id == selectedId
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = if (selected) VoltLime.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant,
                border = BorderStroke(
                    width = if (selected) 1.5.dp else 1.dp,
                    color = if (selected) VoltLime else MaterialTheme.colorScheme.outline.copy(alpha = 0.35f),
                ),
                modifier = Modifier.fillMaxWidth().clickable { onSelect(option) },
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(text = option.label, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurface)
                        option.badge?.let { badge ->
                            Surface(shape = RoundedCornerShape(6.dp), color = VoltLime.copy(alpha = 0.2f)) {
                                Text(text = badge, color = VoltLime, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp))
                            }
                        }
                    }
                    Text(text = option.price, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = if (selected) VoltLime else MaterialTheme.colorScheme.onSurface)
                }
            }
        }
    }
}

@Composable
internal fun PaywallBillingStatusBanner(statusMessage: String?) {
    if (statusMessage.isNullOrBlank()) return
    val isError = statusMessage.contains("fail", ignoreCase = true) ||
        statusMessage.contains("error", ignoreCase = true) ||
        statusMessage.contains("unable", ignoreCase = true)
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = if (isError) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.35f),
        border = BorderStroke(1.dp, if (isError) MaterialTheme.colorScheme.error.copy(alpha = 0.5f) else MaterialTheme.colorScheme.primary.copy(alpha = 0.4f)),
        modifier = Modifier.fillMaxWidth().padding(top = 10.dp),
    ) {
        Text(
            text = statusMessage,
            style = MaterialTheme.typography.bodySmall,
            color = if (isError) MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onSurface,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
        )
    }
}

@Composable
internal fun PaywallLegalDisclosureFooter(disclosure: String) {
    val uriHandler = LocalUriHandler.current
    Column(modifier = Modifier.fillMaxWidth().padding(top = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(text = disclosure, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = { uriHandler.openUri("https://fc.dirzaaulia.com/terms") }) {
                Text(text = "Terms", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
            TextButton(onClick = { uriHandler.openUri("https://fc.dirzaaulia.com/privacy") }) {
                Text(text = "Privacy Policy", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}
