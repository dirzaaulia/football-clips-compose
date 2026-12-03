package com.dirzaaulia.footballclips.ui.player

import android.content.Context
import android.graphics.Color as AndroidColor
import android.telephony.TelephonyManager
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.dirzaaulia.footballclips.util.GeoCountryCache
import com.dirzaaulia.footballclips.util.getDeviceCountryCode

@Composable
internal fun FullscreenPlayerOverlay(customView: View) {
    AndroidView(
        factory = { ctx ->
            FrameLayout(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT,
                )
                (customView.parent as? ViewGroup)?.removeView(customView)
                addView(customView)
                setBackgroundColor(AndroidColor.BLACK)
            }
        },
        modifier = Modifier.fillMaxSize(),
    )
}

internal fun resolveUserCountry(context: Context): String {
    GeoCountryCache.ipCountryCode?.takeIf { it.length == 2 }?.let { return it }
    return try {
        val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
        val network = tm?.networkCountryIso?.trim()?.uppercase()
        val sim = tm?.simCountryIso?.trim()?.uppercase()
        when {
            !network.isNullOrBlank() && network.length == 2 -> network
            !sim.isNullOrBlank() && sim.length == 2 -> sim
            else -> getDeviceCountryCode()
        }
    } catch (_: Throwable) {
        getDeviceCountryCode()
    }
}
