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
import java.util.Locale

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
    return try {
        val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
        val sim = tm?.simCountryIso?.uppercase()
        val network = tm?.networkCountryIso?.uppercase()
        val locale = Locale.getDefault().country.uppercase()
        when {
            !sim.isNullOrBlank() -> sim
            !network.isNullOrBlank() -> network
            !locale.isNullOrBlank() -> locale
            else -> "US"
        }
    } catch (_: Throwable) {
        Locale.getDefault().country.uppercase().ifBlank { "US" }
    }
}
