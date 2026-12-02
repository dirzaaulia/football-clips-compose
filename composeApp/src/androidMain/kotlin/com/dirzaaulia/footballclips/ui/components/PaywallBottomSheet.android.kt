package com.dirzaaulia.footballclips.ui.components.paywall

import androidx.compose.runtime.Composable
import com.revenuecat.purchases.Offerings
import com.revenuecat.purchases.Package
import com.revenuecat.purchases.PackageType

@Composable
actual fun extractOfferingInfo(offerings: Any?): OfferingDisplayInfo? {
    if (offerings is OfferingDisplayInfo) return offerings
    val rcOfferings = offerings as? Offerings ?: return null
    val allPackages = (rcOfferings.current?.availablePackages ?: emptyList())
        .ifEmpty { rcOfferings.all.values.flatMap { it.availablePackages } }
        .distinctBy { it.identifier }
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
