package com.dirzaaulia.footballclips.ui.player

import android.content.Context
import android.graphics.Color as AndroidColor
import android.telephony.TelephonyManager
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.dirzaaulia.footballclips.util.GeoCountryCache
import com.dirzaaulia.footballclips.util.getDeviceCountryCode

@Composable
internal fun FullscreenPlayerOverlay(
    customView: View,
    onExitFullscreen: () -> Unit,
) {
    Dialog(
        onDismissRequest = onExitFullscreen,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
            dismissOnBackPress = true,
            dismissOnClickOutside = false,
        ),
    ) {
        FullscreenImmersiveEffect()
        Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {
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
                onRelease = { container -> container.removeView(customView) },
                modifier = Modifier.fillMaxSize(),
            )
        }
    }
}

@Composable
private fun FullscreenImmersiveEffect() {
    val dialogView = LocalView.current
    DisposableEffect(dialogView) {
        val window = (dialogView.parent as? DialogWindowProvider)?.window
        val controller = window?.let { WindowCompat.getInsetsController(it, dialogView) }
        controller?.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller?.hide(WindowInsetsCompat.Type.systemBars())
        onDispose {
            controller?.show(WindowInsetsCompat.Type.systemBars())
        }
    }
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
