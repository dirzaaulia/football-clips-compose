package com.dirzaaulia.footballclips.data.billing

import android.app.Activity
import com.dirzaaulia.footballclips.util.ActivityHolder
import com.revenuecat.purchases.CustomerInfo
import com.revenuecat.purchases.Offerings
import com.revenuecat.purchases.Package
import com.revenuecat.purchases.PurchaseParams
import com.revenuecat.purchases.Purchases
import com.revenuecat.purchases.PurchasesError
import com.revenuecat.purchases.interfaces.LogInCallback
import com.revenuecat.purchases.interfaces.PurchaseCallback
import com.revenuecat.purchases.interfaces.ReceiveCustomerInfoCallback
import com.revenuecat.purchases.interfaces.ReceiveOfferingsCallback
import com.revenuecat.purchases.interfaces.SyncPurchasesCallback
import com.revenuecat.purchases.interfaces.UpdatedCustomerInfoListener
import com.revenuecat.purchases.models.StoreTransaction

data class BillingCustomerSnapshot(
    val appUserId: String,
    val isAnonymous: Boolean,
    val hasRemoveAdsEntitlement: Boolean,
    val hasAnyActiveEntitlement: Boolean,
)

data class BillingOfferingSnapshot(
    val rawOfferings: Any,
    val packageCount: Int,
    val primaryProductId: String,
    val primaryPrice: String,
)

data class BillingPackageInfo(
    val rawPackage: Any,
    val productId: String,
    val formattedPrice: String,
)

data class BillingErrorInfo(
    val codeName: String,
    val message: String,
)

interface PurchasesGateway {
    val isConfigured: Boolean
    val currentAppUserId: String
    val isAnonymous: Boolean
    fun currentActivity(): Activity?
    fun extractPackageInfo(packageToPurchase: Any): BillingPackageInfo?
    fun setCustomerInfoListener(onUpdated: (BillingCustomerSnapshot) -> Unit)
    fun getCustomerInfo(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    )
    fun getOfferings(
        onSuccess: (BillingOfferingSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    )
    fun purchase(
        activity: Activity,
        packageInfo: BillingPackageInfo,
        onCompleted: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo, Boolean) -> Unit,
    )
    fun restorePurchases(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    )
    fun syncPurchases(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    )
    fun logIn(
        userId: String,
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    )
    fun logOut(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    )
}

class RevenueCatPurchasesGateway(
    private val activityProvider: () -> Activity? = { ActivityHolder.currentActivity },
) : PurchasesGateway {

    override val isConfigured: Boolean
        get() = Purchases.isConfigured

    override val currentAppUserId: String
        get() = Purchases.sharedInstance.appUserID

    override val isAnonymous: Boolean
        get() = Purchases.sharedInstance.isAnonymous

    override fun currentActivity(): Activity? = activityProvider()

    override fun extractPackageInfo(packageToPurchase: Any): BillingPackageInfo? {
        val rcPackage = packageToPurchase as? Package ?: return null
        return BillingPackageInfo(
            rawPackage = rcPackage,
            productId = rcPackage.product.id,
            formattedPrice = rcPackage.product.price.formatted,
        )
    }

    override fun setCustomerInfoListener(onUpdated: (BillingCustomerSnapshot) -> Unit) {
        Purchases.sharedInstance.updatedCustomerInfoListener = UpdatedCustomerInfoListener { info ->
            onUpdated(info.toSnapshot())
        }
    }

    override fun getCustomerInfo(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        Purchases.sharedInstance.getCustomerInfo(object : ReceiveCustomerInfoCallback {
            override fun onReceived(customerInfo: CustomerInfo) = onSuccess(customerInfo.toSnapshot())
            override fun onError(error: PurchasesError) = onError(error.toErrorInfo())
        })
    }

    override fun getOfferings(
        onSuccess: (BillingOfferingSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        Purchases.sharedInstance.getOfferings(object : ReceiveOfferingsCallback {
            override fun onReceived(offerings: Offerings) = onSuccess(offerings.toSnapshot())
            override fun onError(error: PurchasesError) = onError(error.toErrorInfo())
        })
    }

    override fun purchase(
        activity: Activity,
        packageInfo: BillingPackageInfo,
        onCompleted: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo, Boolean) -> Unit,
    ) {
        val rcPackage = packageInfo.rawPackage as? Package
        if (rcPackage == null) {
            onError(BillingErrorInfo("INVALID_PACKAGE", "Invalid RevenueCat package"), false)
            return
        }
        Purchases.sharedInstance.purchase(
            PurchaseParams.Builder(activity, rcPackage).build(),
            object : PurchaseCallback {
                override fun onCompleted(storeTransaction: StoreTransaction, customerInfo: CustomerInfo) =
                    onCompleted(customerInfo.toSnapshot())
                override fun onError(error: PurchasesError, userCancelled: Boolean) =
                    onError(error.toErrorInfo(), userCancelled)
            },
        )
    }

    override fun restorePurchases(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        Purchases.sharedInstance.restorePurchases(object : ReceiveCustomerInfoCallback {
            override fun onReceived(customerInfo: CustomerInfo) = onSuccess(customerInfo.toSnapshot())
            override fun onError(error: PurchasesError) = onError(error.toErrorInfo())
        })
    }

    override fun syncPurchases(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        Purchases.sharedInstance.syncPurchases(object : SyncPurchasesCallback {
            override fun onSuccess(customerInfo: CustomerInfo) = onSuccess(customerInfo.toSnapshot())
            override fun onError(error: PurchasesError) = onError(error.toErrorInfo())
        })
    }

    override fun logIn(
        userId: String,
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        Purchases.sharedInstance.logIn(
            userId,
            object : LogInCallback {
                override fun onReceived(customerInfo: CustomerInfo, created: Boolean) =
                    onSuccess(customerInfo.toSnapshot())
                override fun onError(error: PurchasesError) = onError(error.toErrorInfo())
            },
        )
    }

    override fun logOut(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        Purchases.sharedInstance.logOut(object : ReceiveCustomerInfoCallback {
            override fun onReceived(customerInfo: CustomerInfo) = onSuccess(customerInfo.toSnapshot())
            override fun onError(error: PurchasesError) = onError(error.toErrorInfo())
        })
    }

    private fun CustomerInfo.toSnapshot(): BillingCustomerSnapshot = BillingCustomerSnapshot(
        appUserId = Purchases.sharedInstance.appUserID,
        isAnonymous = Purchases.sharedInstance.isAnonymous,
        hasRemoveAdsEntitlement = entitlements["remove_ads"]?.isActive == true,
        hasAnyActiveEntitlement = entitlements.active.isNotEmpty(),
    )

    private fun Offerings.toSnapshot(): BillingOfferingSnapshot {
        val allPackages = all.values.flatMap { it.availablePackages }
        val primary = current?.monthly
            ?: current?.availablePackages?.firstOrNull()
            ?: allPackages.firstOrNull()
        return BillingOfferingSnapshot(
            rawOfferings = this,
            packageCount = allPackages.size,
            primaryProductId = primary?.product?.id ?: "none",
            primaryPrice = primary?.product?.price?.formatted ?: "unknown",
        )
    }

    private fun PurchasesError.toErrorInfo(): BillingErrorInfo = BillingErrorInfo(
        codeName = code.name,
        message = message,
    )
}
