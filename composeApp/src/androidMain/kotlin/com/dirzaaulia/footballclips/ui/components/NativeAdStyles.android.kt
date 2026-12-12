package com.dirzaaulia.footballclips.ui.components.ad

import android.content.Context
import android.graphics.Color as AndroidColor
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.google.android.libraries.ads.mobile.sdk.nativead.MediaView
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAd
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAdView

private fun createPrioritizedMediaView(
    ctx: Context,
    nativeAd: NativeAd,
    widthDp: Int,
    heightDp: Int,
    endMarginDp: Int,
): Pair<FrameLayout, MediaView> {
    val container = FrameLayout(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(widthDp.dpToPx(ctx), heightDp.dpToPx(ctx)).apply {
            setMargins(0, 0, endMarginDp.dpToPx(ctx), 0)
        }
        setBackgroundColor(AndroidColor.parseColor("#0B0C10"))
    }
    val mediaView = MediaView(ctx).apply {
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT,
        )
        imageScaleType = ImageView.ScaleType.FIT_CENTER
    }
    mediaView.mediaContent = nativeAd.mediaContent
    container.addView(mediaView)
    return container to mediaView
}

private fun createCompactBadge(ctx: Context, label: String): TextView {
    val badgeBg = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#1C1E24"))
        setStroke(1.dpToPx(ctx), AndroidColor.parseColor("#DFFF00"))
        cornerRadius = 6.dpToPx(ctx).toFloat()
    }
    return TextView(ctx).apply {
        text = label
        setTextColor(AndroidColor.parseColor("#DFFF00"))
        textSize = 11f
        setTypeface(null, Typeface.BOLD)
        background = badgeBg
        setPadding(6.dpToPx(ctx), 2.dpToPx(ctx), 6.dpToPx(ctx), 2.dpToPx(ctx))
    }
}

private fun createVoltCta(ctx: Context, label: String): TextView {
    val ctaBg = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#DFFF00"))
        cornerRadius = 8.dpToPx(ctx).toFloat()
    }
    return TextView(ctx).apply {
        text = label
        setTextColor(AndroidColor.parseColor("#0B0C10"))
        textSize = 11f
        setTypeface(null, Typeface.BOLD)
        background = ctaBg
        gravity = Gravity.CENTER
        setPadding(12.dpToPx(ctx), 5.dpToPx(ctx), 12.dpToPx(ctx), 5.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply {
            setMargins(0, 6.dpToPx(ctx), 0, 0)
        }
    }
}

internal fun createMatchAdView(ctx: Context, nativeView: NativeAdView, nativeAd: NativeAd) {
    nativeView.layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT,
    )
    val rootLayout = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT,
        )
        setBackgroundColor(AndroidColor.parseColor("#111318"))
        setPadding(10.dpToPx(ctx), 8.dpToPx(ctx), 12.dpToPx(ctx), 8.dpToPx(ctx))
    }
    val (mediaContainer, mediaView) = createPrioritizedMediaView(
        ctx = ctx,
        nativeAd = nativeAd,
        widthDp = 160,
        heightDp = 120,
        endMarginDp = 10,
    )
    rootLayout.addView(mediaContainer)
    rootLayout.addView(buildMatchAdInfoColumn(ctx, nativeView, nativeAd))
    nativeView.addView(rootLayout)
    nativeView.registerNativeAd(nativeAd, mediaView)
}

private fun buildMatchAdInfoColumn(
    ctx: Context,
    nativeView: NativeAdView,
    nativeAd: NativeAd,
): LinearLayout {
    val infoColumn = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    infoColumn.addView(buildMatchAdBadgeRow(ctx, nativeView, nativeAd))
    val headlineView = TextView(ctx).apply {
        text = nativeAd.headline
        setTextColor(AndroidColor.WHITE)
        textSize = 12f
        setTypeface(null, Typeface.BOLD)
        maxLines = 2
        ellipsize = TextUtils.TruncateAt.END
    }
    infoColumn.addView(headlineView)
    nativeView.headlineView = headlineView
    if (!nativeAd.body.isNullOrBlank()) {
        val bodyView = TextView(ctx).apply {
            text = nativeAd.body
            setTextColor(AndroidColor.parseColor("#94A3B8"))
            textSize = 11f
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        infoColumn.addView(bodyView)
        nativeView.bodyView = bodyView
    }
    val ctaView = createVoltCta(ctx, nativeAd.callToAction ?: "View")
    infoColumn.addView(ctaView)
    nativeView.callToActionView = ctaView
    return infoColumn
}

private fun buildMatchAdBadgeRow(
    ctx: Context,
    nativeView: NativeAdView,
    nativeAd: NativeAd,
): LinearLayout {
    val badgeRow = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply { setMargins(0, 0, 0, 4.dpToPx(ctx)) }
    }
    nativeAd.icon?.drawable?.let { drawable ->
        val iconView = ImageView(ctx).apply {
            setImageDrawable(drawable)
            layoutParams = LinearLayout.LayoutParams(16.dpToPx(ctx), 16.dpToPx(ctx)).apply {
                setMargins(0, 0, 6.dpToPx(ctx), 0)
            }
        }
        badgeRow.addView(iconView)
        nativeView.iconView = iconView
    }
    badgeRow.addView(createCompactBadge(ctx, "Sponsored"))
    return badgeRow
}

internal fun createStandingsAdView(ctx: Context, nativeView: NativeAdView, nativeAd: NativeAd) {
    nativeView.layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT,
    )
    val rootLayout = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT,
        )
        setBackgroundColor(AndroidColor.parseColor("#111318"))
        setPadding(10.dpToPx(ctx), 6.dpToPx(ctx), 10.dpToPx(ctx), 6.dpToPx(ctx))
    }

    val (mediaContainer, mediaView) = createPrioritizedMediaView(
        ctx = ctx,
        nativeAd = nativeAd,
        widthDp = 156,
        heightDp = 120,
        endMarginDp = 10,
    )
    rootLayout.addView(mediaContainer)

    val textCol = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    textCol.addView(createCompactBadge(ctx, "Ad • Partner").apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply { setMargins(0, 0, 0, 4.dpToPx(ctx)) }
    })

    val headlineView = TextView(ctx).apply {
        text = nativeAd.headline
        setTextColor(AndroidColor.WHITE)
        textSize = 12f
        setTypeface(null, Typeface.BOLD)
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
    }
    textCol.addView(headlineView)
    nativeView.headlineView = headlineView

    val bodyView = TextView(ctx).apply {
        text = nativeAd.body ?: (nativeAd.advertiser ?: "")
        setTextColor(AndroidColor.parseColor("#94A3B8"))
        textSize = 11f
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
    }
    textCol.addView(bodyView)
    nativeView.bodyView = bodyView

    val ctaView = createVoltCta(ctx, nativeAd.callToAction ?: "View")
    textCol.addView(ctaView)
    nativeView.callToActionView = ctaView

    rootLayout.addView(textCol)
    nativeView.addView(rootLayout)
    nativeView.registerNativeAd(nativeAd, mediaView)
}
