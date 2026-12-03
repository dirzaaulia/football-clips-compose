package com.dirzaaulia.footballclips.data.billing

import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow

interface BillingManager {
    val isPremium: StateFlow<Boolean>
    val offerings: StateFlow<Any?>
    val offeringsError: StateFlow<String?>
    val customerInfo: StateFlow<CustomerInfoModel?>
    val isLoading: StateFlow<Boolean>
    val errorEvent: SharedFlow<String>
    val messageEvent: SharedFlow<String>

    fun identify(userId: String)
    fun retryLoadOfferings()
    fun syncPurchases(onComplete: ((isPremium: Boolean) -> Unit)? = null)
    fun purchasePackage(packageToPurchase: Any, onComplete: ((isPremium: Boolean) -> Unit)? = null)
    fun purchaseTipPackage(packageToPurchase: Any, onComplete: ((success: Boolean) -> Unit)? = null)
    fun restorePurchases(onComplete: ((isPremium: Boolean) -> Unit)? = null)
    fun logOut()
}

data class CustomerInfoModel(
    val platform: String,
    val userId: String,
    val isActive: Boolean,
    val isAnonymous: Boolean = false
)
