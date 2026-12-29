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

internal fun createHighlightAdView(ctx: Context, nativeView: NativeAdView, nativeAd: NativeAd) {
    nativeView.layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT,
    )
    val rootLayout = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT,
        )
        setBackgroundColor(AndroidColor.parseColor("#1B2029"))
    }
    rootLayout.addView(createHighlightAdHeaderRow(ctx, nativeAd))
    val (mediaContainer, mediaView) = createHighlightMediaSection(ctx, nativeAd)
    rootLayout.addView(mediaContainer)
    rootLayout.addView(createHighlightFooterRow(ctx, nativeView, nativeAd))
    nativeView.addView(rootLayout)
    nativeView.registerNativeAd(nativeAd, mediaView)
}

private fun createHighlightAdHeaderRow(ctx: Context, nativeAd: NativeAd): LinearLayout {
    val headerRow = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setBackgroundColor(AndroidColor.parseColor("#232A36"))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        )
        // Reserve trailing space for the Google AdChoices overlay icon.
        setPadding(12.dpToPx(ctx), 6.dpToPx(ctx), 36.dpToPx(ctx), 6.dpToPx(ctx))
    }
    headerRow.addView(createHighlightAdBadge(ctx))
    val label = nativeAd.advertiser?.takeIf { it.isNotBlank() }?.let { "Advertisement · $it" } ?: "Advertisement"
    headerRow.addView(
        TextView(ctx).apply {
            text = label
            setTextColor(AndroidColor.parseColor("#CBD5E1"))
            textSize = 11f
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        },
    )
    return headerRow
}

private fun createHighlightAdBadge(ctx: Context): TextView {
    val badgeDrawable = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#F59E0B"))
        cornerRadius = 4.dpToPx(ctx).toFloat()
    }
    return TextView(ctx).apply {
        text = "Ad"
        setTextColor(AndroidColor.parseColor("#0B0C10"))
        textSize = 12f
        setTypeface(null, Typeface.BOLD)
        background = badgeDrawable
        setPadding(7.dpToPx(ctx), 1.dpToPx(ctx), 7.dpToPx(ctx), 1.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply { setMargins(0, 0, 8.dpToPx(ctx), 0) }
    }
}

private fun createHighlightMediaSection(ctx: Context, nativeAd: NativeAd): Pair<FrameLayout, MediaView> {
    val mediaContainer = FrameLayout(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        minimumHeight = 120.dpToPx(ctx)
        minimumWidth = 120.dpToPx(ctx)
        setBackgroundColor(AndroidColor.parseColor("#0F131A"))
    }
    val mediaView = MediaView(ctx).apply {
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT,
        )
        minimumHeight = 120.dpToPx(ctx)
        minimumWidth = 120.dpToPx(ctx)
        imageScaleType = ImageView.ScaleType.FIT_CENTER
        mediaContent = nativeAd.mediaContent
    }
    mediaContainer.addView(mediaView)
    return mediaContainer to mediaView
}

private fun createHighlightFooterRow(
    ctx: Context,
    nativeView: NativeAdView,
    nativeAd: NativeAd,
): LinearLayout {
    val footerRow = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        )
        setPadding(12.dpToPx(ctx), 10.dpToPx(ctx), 12.dpToPx(ctx), 10.dpToPx(ctx))
    }
    val iconView = ImageView(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(32.dpToPx(ctx), 32.dpToPx(ctx)).apply {
            setMargins(0, 0, 10.dpToPx(ctx), 0)
        }
    }
    populateIcon(iconView, nativeAd)
    nativeView.iconView = iconView
    footerRow.addView(iconView)
    footerRow.addView(createHighlightTextColumn(ctx, nativeView, nativeAd))
    val ctaView = createHighlightCtaView(ctx, nativeAd.callToAction ?: "Learn more")
    nativeView.callToActionView = ctaView
    footerRow.addView(ctaView)
    return footerRow
}

private fun createHighlightTextColumn(
    ctx: Context,
    nativeView: NativeAdView,
    nativeAd: NativeAd,
): LinearLayout {
    val textColumn = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            setMargins(0, 0, 10.dpToPx(ctx), 0)
        }
    }
    val headlineView = TextView(ctx).apply {
        text = nativeAd.headline
        setTextColor(AndroidColor.WHITE)
        textSize = 13f
        setTypeface(null, Typeface.BOLD)
        maxLines = 2
        ellipsize = TextUtils.TruncateAt.END
    }
    textColumn.addView(headlineView)
    nativeView.headlineView = headlineView
    val bodyText = nativeAd.body ?: nativeAd.advertiser
    if (!bodyText.isNullOrBlank()) {
        val bodyView = TextView(ctx).apply {
            text = bodyText
            setTextColor(AndroidColor.parseColor("#CBD5E1"))
            textSize = 11f
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        textColumn.addView(bodyView)
        nativeView.bodyView = bodyView
    }
    return textColumn
}

private fun createHighlightCtaView(ctx: Context, ctaText: String): TextView {
    val ctaBackground = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#2563EB"))
        cornerRadius = 10.dpToPx(ctx).toFloat()
    }
    return TextView(ctx).apply {
        text = ctaText
        setTextColor(AndroidColor.WHITE)
        textSize = 12f
        setTypeface(null, Typeface.BOLD)
        background = ctaBackground
        gravity = Gravity.CENTER
        setPadding(12.dpToPx(ctx), 7.dpToPx(ctx), 12.dpToPx(ctx), 7.dpToPx(ctx))
    }
}
