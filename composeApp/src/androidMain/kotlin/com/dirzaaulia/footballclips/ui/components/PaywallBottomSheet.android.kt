package com.dirzaaulia.footballclips.ui.components.paywall

import androidx.compose.runtime.Composable
import com.dirzaaulia.footballclips.ui.theme.AppBrand
import com.revenuecat.purchases.Offerings
import com.revenuecat.purchases.Package
import com.revenuecat.purchases.PackageType

@Composable
actual fun extractOfferingInfo(offerings: Any?): OfferingDisplayInfo? {
    if (offerings is OfferingDisplayInfo) return offerings
    val rcOfferings = offerings as? Offerings ?: return null
    val proOffering = rcOfferings.current ?: rcOfferings.all["remove_ads"] ?: return null
    val allPackages = proOffering.availablePackages.distinctBy { it.identifier }
    if (allPackages.isEmpty()) return null

    val options = allPackages.map { pkg -> pkg.toOption() }
    val primary = options.firstOrNull { it.label == "Annual" }
        ?: options.firstOrNull { it.label == "Monthly" }
        ?: options.first()

    return OfferingDisplayInfo(
        price = primary.price,
        rcPackage = primary.rcPackage,
        packages = options,
    )
}

@Composable
actual fun extractTipJarPackages(offerings: Any?): List<TipJarPackageOption> {
    val rcOfferings = offerings as? Offerings ?: return emptyList()
    val tipOffering = rcOfferings.all["tip_jar"] ?: return emptyList()
    return tipOffering.availablePackages
        .sortedBy { it.product.price.amountMicros }
        .map { pkg ->
            val pid = pkg.product.id.lowercase()
            val (title, subtitle) = when {
                pid.contains("coffee") -> "Coffee Tip" to "Fuel late-night matchday updates"
                pid.contains("matchday") -> "Matchday Boost" to "Keep FC free & tactical pitch running"
                pid.contains("champion") -> "Champion Supporter" to "Back independent ${AppBrand.FULL_NAME} development"
                else -> "Developer Tip" to "One-time thank-you via Google Play"
            }
            TipJarPackageOption(
                id = pkg.identifier,
                productId = pkg.product.id,
                title = title,
                subtitle = subtitle,
                price = pkg.product.price.formatted,
                rcPackage = pkg,
            )
        }
}

private fun Package.toOption(): OfferingPackageOption {
    val (label, badge) = when (packageType) {
        PackageType.ANNUAL -> "Annual" to "Best Value"
        PackageType.MONTHLY -> "Monthly" to null
        PackageType.LIFETIME -> "Lifetime" to "One-Time"
        else -> identifier.replace('_', ' ').replaceFirstChar { it.uppercase() } to null
    }
    val isRecurring = packageType == PackageType.ANNUAL ||
        packageType == PackageType.MONTHLY ||
        packageType == PackageType.WEEKLY ||
        packageType == PackageType.TWO_MONTH ||
        packageType == PackageType.THREE_MONTH ||
        packageType == PackageType.SIX_MONTH
    val disclosure = when (packageType) {
        PackageType.ANNUAL -> "Renews annually on Google Play until cancelled. Cancel anytime in Play Store."
        PackageType.MONTHLY -> "Renews monthly on Google Play until cancelled. Cancel anytime in Play Store."
        PackageType.LIFETIME -> "One-time lifetime unlock on Google Play. No recurring charge."
        else -> if (isRecurring) {
            "Auto-renewing Google Play subscription. Cancel anytime in Play Store settings."
        } else {
            "One-time unlock on Google Play. No recurring charge."
        }
    }
    return OfferingPackageOption(
        id = identifier,
        label = label,
        price = product.price.formatted,
        badge = badge,
        rcPackage = this,
        isRecurring = isRecurring,
        billingDisclosure = disclosure,
    )
}
