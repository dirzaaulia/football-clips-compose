package com.dirzaaulia.footballclips.data.admob

import android.content.Context
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.concurrent.atomic.AtomicInteger

private val KNOWN_ADBLOCK_DNS_HOSTS = listOf(
    "adguard",
    "nextdns",
    "controld",
    "mullvad",
    "rethink",
    "cleanbrowsing",
    "blokada",
    "pihole",
)

internal fun evaluateAdBlockSignals(
    hasValidatedNetwork: Boolean,
    privateDnsActive: Boolean,
    privateDnsHost: String?,
    consecutiveNetworkFailures: Int,
): Boolean {
    if (!hasValidatedNetwork) return false
    val normalizedHost = privateDnsHost?.lowercase().orEmpty()
    if (normalizedHost.isNotBlank() && KNOWN_ADBLOCK_DNS_HOSTS.any { normalizedHost.contains(it) }) {
        return true
    }
    if (privateDnsActive && consecutiveNetworkFailures >= 1) return true
    return consecutiveNetworkFailures >= 2
}

actual class AdBlockerDetector(
    private val context: Context,
) {
    private val _isAdBlocked = MutableStateFlow(false)
    actual val isAdBlocked: StateFlow<Boolean> = _isAdBlocked.asStateFlow()

    private val failureCount = AtomicInteger(0)
    @Volatile
    private var lastFailureAtMs: Long = 0L

    init {
        refreshNetworkSignals()
        registerNetworkObserver()
    }

    private fun registerNetworkObserver() {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
        runCatching {
            cm.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) = refreshNetworkSignals()
                override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) = refreshNetworkSignals()
                override fun onLinkPropertiesChanged(network: Network, linkProperties: LinkProperties) = refreshNetworkSignals()
                override fun onLost(network: Network) = refreshNetworkSignals()
            })
        }
    }

    actual fun isPrivateDnsActive(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return false
        val linkProps = currentLinkProperties() ?: return false
        return linkProps.isPrivateDnsActive
    }

    actual fun recordAdNetworkFailure() {
        lastFailureAtMs = System.currentTimeMillis()
        val count = failureCount.incrementAndGet()
        evaluateCurrentState(count)
    }

    actual fun recordAdLoaded() {
        failureCount.set(0)
        lastFailureAtMs = 0L
        _isAdBlocked.value = false
    }

    actual fun refreshNetworkSignals() {
        val lastFail = lastFailureAtMs
        if (lastFail > 0L && System.currentTimeMillis() - lastFail >= 300_000L) {
            failureCount.set(0)
            lastFailureAtMs = 0L
        }
        evaluateCurrentState(failureCount.get())
    }

    private fun evaluateCurrentState(failures: Int) {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val activeNetwork = cm?.activeNetwork
        val caps = activeNetwork?.let { cm.getNetworkCapabilities(it) }
        val validated = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true
        val linkProps = activeNetwork?.let { cm.getLinkProperties(it) }
        val dnsActive = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            linkProps?.isPrivateDnsActive == true
        } else {
            false
        }
        val dnsHost = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            linkProps?.privateDnsServerName
        } else {
            null
        }
        _isAdBlocked.value = evaluateAdBlockSignals(
            hasValidatedNetwork = validated,
            privateDnsActive = dnsActive,
            privateDnsHost = dnsHost,
            consecutiveNetworkFailures = failures,
        )
    }

    private fun currentLinkProperties(): LinkProperties? {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return null
        return cm.activeNetwork?.let { cm.getLinkProperties(it) }
    }
}
