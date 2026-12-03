package com.dirzaaulia.footballclips.util

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.telephony.TelephonyManager
import java.util.Locale
import java.util.TimeZone

private val TIMEZONE_TO_COUNTRY = mapOf(
    "Asia/Jakarta" to "ID",
    "Asia/Makassar" to "ID",
    "Asia/Pontianak" to "ID",
    "Asia/Jayapura" to "ID",
    "Asia/Singapore" to "SG",
    "Asia/Kuala_Lumpur" to "MY",
    "Asia/Bangkok" to "TH",
    "Asia/Tokyo" to "JP",
    "Asia/Seoul" to "KR",
    "Europe/London" to "GB",
    "Europe/Madrid" to "ES",
    "Europe/Berlin" to "DE",
    "Europe/Paris" to "FR",
    "Europe/Rome" to "IT",
    "America/New_York" to "US",
    "America/Chicago" to "US",
    "America/Denver" to "US",
    "America/Los_Angeles" to "US",
    "America/Sao_Paulo" to "BR",
    "Australia/Sydney" to "AU",
)

actual fun openUrl(url: String) {
    val context = ActivityHolder.currentActivity ?: return
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
    context.startActivity(intent)
}

actual fun shareText(title: String, text: String, url: String) {
    val context = ActivityHolder.currentActivity ?: return
    val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_SUBJECT, title)
        putExtra(Intent.EXTRA_TEXT, if (text.isNotBlank()) "$text\n$url" else url)
    }
    context.startActivity(Intent.createChooser(shareIntent, title))
}

actual val isWasmTarget: Boolean = false

actual fun getDeviceCountryCode(): String {
    GeoCountryCache.ipCountryCode?.takeIf { it.length == 2 }?.let { return it }
    val context = ActivityHolder.currentActivity
    if (context != null) {
        runCatching {
            val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
            val network = tm?.networkCountryIso?.trim()?.uppercase()
            if (!network.isNullOrBlank() && network.length == 2) return network
            val sim = tm?.simCountryIso?.trim()?.uppercase()
            if (!sim.isNullOrBlank() && sim.length == 2) return sim
        }
    }
    TIMEZONE_TO_COUNTRY[TimeZone.getDefault().id]?.let { return it }
    return Locale.getDefault().country.trim().uppercase()
}
