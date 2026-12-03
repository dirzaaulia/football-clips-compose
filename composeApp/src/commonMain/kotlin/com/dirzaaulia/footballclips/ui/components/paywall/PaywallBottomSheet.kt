package com.dirzaaulia.footballclips.ui.components.paywall

import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.billing.CustomerInfoModel
import com.dirzaaulia.footballclips.data.model.remote.Profile
import com.dirzaaulia.footballclips.ui.adaptive.LocalIsBigScreen
import com.dirzaaulia.footballclips.ui.components.common.ModalSideSheet
import com.dirzaaulia.footballclips.util.isWasmTarget

enum class PaywallState {
    PREMIUM_ACTIVE,
    VERIFYING,
    NON_PREMIUM
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PaywallBottomSheet(
    isPremium: Boolean,
    profile: Profile?,
    customerInfo: CustomerInfoModel?,
    offerings: Any?,
    offeringsError: String? = null,
    billingStatusMessage: String? = null,
    isLoading: Boolean = false,
    onSignInClick: () -> Unit,
    onPurchaseClick: (Any) -> Unit,
    onRestoreClick: () -> Unit = {},
    onRetryOfferings: () -> Unit = {},
    onSignOutClick: () -> Unit,
    onDismiss: () -> Unit
) {
    val displayInfo = extractOfferingInfo(offerings)
    val isWasm = isWasmTarget
    val isBigScreen = LocalIsBigScreen.current
    val shouldUseSideSheet = isBigScreen

    val paywallState = when {
        isLoading -> PaywallState.VERIFYING
        isPremium || (customerInfo?.isActive == true) -> PaywallState.PREMIUM_ACTIVE
        else -> PaywallState.NON_PREMIUM
    }

    if (shouldUseSideSheet) {
        ModalSideSheet(
            onDismissRequest = onDismiss,
            sheetWidth = 480.dp,
            containerColor = MaterialTheme.colorScheme.surface,
        ) {
            PaywallSheetContent(
                isSideSheet = true,
                isWasm = isWasm,
                paywallState = paywallState,
                displayInfo = displayInfo,
                offeringsError = offeringsError,
                billingStatusMessage = billingStatusMessage,
                profile = profile,
                customerInfo = customerInfo,
                isLoading = isLoading,
                onSignInClick = onSignInClick,
                onPurchaseClick = onPurchaseClick,
                onRestoreClick = onRestoreClick,
                onRetryOfferings = onRetryOfferings,
                onSignOutClick = onSignOutClick,
                onDismiss = onDismiss,
            )
        }
    } else {
        ModalBottomSheet(
            onDismissRequest = onDismiss,
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface,
            dragHandle = { BottomSheetDefaults.DragHandle(color = MaterialTheme.colorScheme.primary) },
        ) {
            PaywallSheetContent(
                isSideSheet = false,
                isWasm = isWasm,
                paywallState = paywallState,
                displayInfo = displayInfo,
                offeringsError = offeringsError,
                billingStatusMessage = billingStatusMessage,
                profile = profile,
                customerInfo = customerInfo,
                isLoading = isLoading,
                onSignInClick = onSignInClick,
                onPurchaseClick = onPurchaseClick,
                onRestoreClick = onRestoreClick,
                onRetryOfferings = onRetryOfferings,
                onSignOutClick = onSignOutClick,
                onDismiss = onDismiss,
            )
        }
    }
}

data class OfferingPackageOption(
    val id: String,
    val label: String,
    val price: String,
    val badge: String? = null,
    val rcPackage: Any,
    val isRecurring: Boolean = false,
    val billingDisclosure: String = "One-time lifetime unlock on Google Play. No recurring charge.",
)

data class OfferingDisplayInfo(
    val price: String,
    val rcPackage: Any,
    val packages: List<OfferingPackageOption> = emptyList(),
)

data class TipJarPackageOption(
    val id: String,
    val productId: String,
    val title: String,
    val subtitle: String,
    val price: String,
    val rcPackage: Any,
)

@Composable
expect fun extractOfferingInfo(offerings: Any?): OfferingDisplayInfo?

@Composable
expect fun extractTipJarPackages(offerings: Any?): List<TipJarPackageOption>
