package com.dirzaaulia.footballclips.ui.components.ad

import android.content.Context
import android.graphics.Color as AndroidColor
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.google.android.libraries.ads.mobile.sdk.nativead.MediaView
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAd
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAdView

internal fun Int.dpToPx(context: Context): Int {
    return (this * context.resources.displayMetrics.density).toInt()
}

internal fun bindAdView(ctx: Context, nativeView: NativeAdView, nativeAd: NativeAd, style: NativeAdStyle) {
    nativeView.removeAllViews()
    when (style) {
        NativeAdStyle.HERO -> createHeroAdView(ctx, nativeView, nativeAd)
        NativeAdStyle.HERO_LANDSCAPE -> createLandscapeHeroAdView(ctx, nativeView, nativeAd)
        NativeAdStyle.MATCH -> createMatchAdView(ctx, nativeView, nativeAd)
        NativeAdStyle.HIGHLIGHT -> createHighlightAdView(ctx, nativeView, nativeAd)
        NativeAdStyle.STANDINGS -> createStandingsAdView(ctx, nativeView, nativeAd)
        NativeAdStyle.SHORTS -> createShortsAdView(ctx, nativeView, nativeAd)
    }
    nativeView.post {
        nativeView.requestLayout()
        nativeView.invalidate()
    }
}

internal fun populateIcon(iconView: ImageView, nativeAd: NativeAd) {
    val icon = nativeAd.icon
    if (icon?.drawable != null) {
        iconView.setImageDrawable(icon.drawable)
        iconView.visibility = View.VISIBLE
    } else if (icon?.uri != null) {
        iconView.setImageURI(icon.uri)
        iconView.visibility = View.VISIBLE
    } else {
        iconView.visibility = View.GONE
    }
}

internal fun createHeroAdView(ctx: Context, nativeView: NativeAdView, nativeAd: NativeAd) {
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
        setBackgroundColor(AndroidColor.parseColor("#161618"))
    }

    val mediaContainer = FrameLayout(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            0,
            1f,
        )
        minimumHeight = 120.dpToPx(ctx)
        minimumWidth = 120.dpToPx(ctx)
        setBackgroundColor(AndroidColor.parseColor("#0B0C10"))
    }

    val mediaView = MediaView(ctx).apply {
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT,
            Gravity.CENTER,
        )
        minimumHeight = 120.dpToPx(ctx)
        minimumWidth = 120.dpToPx(ctx)
        imageScaleType = ImageView.ScaleType.FIT_CENTER
    }
    mediaView.mediaContent = nativeAd.mediaContent
    mediaContainer.addView(mediaView)
    rootLayout.addView(mediaContainer)

    val footerLayout = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setBackgroundColor(AndroidColor.parseColor("#121214"))
        setPadding(12.dpToPx(ctx), 10.dpToPx(ctx), 12.dpToPx(ctx), 10.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        )
    }

    val iconView = ImageView(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(44.dpToPx(ctx), 44.dpToPx(ctx)).apply {
            setMargins(0, 0, 10.dpToPx(ctx), 0)
        }
    }
    footerLayout.addView(iconView)
    nativeView.iconView = iconView

    val textColumn = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            setMargins(0, 0, 10.dpToPx(ctx), 0)
        }
    }

    val adBadgeDrawable = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#1C1E24"))
        setStroke(1.dpToPx(ctx), AndroidColor.parseColor("#DFFF00"))
        cornerRadius = 6.dpToPx(ctx).toFloat()
    }
    val adBadgeView = TextView(ctx).apply {
        text = "Sponsored"
        setTextColor(AndroidColor.parseColor("#DFFF00"))
        textSize = 11f
        setTypeface(null, Typeface.BOLD)
        background = adBadgeDrawable
        setPadding(6.dpToPx(ctx), 2.dpToPx(ctx), 6.dpToPx(ctx), 2.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply {
            setMargins(0, 0, 0, 3.dpToPx(ctx))
        }
    }
    textColumn.addView(adBadgeView)

    val headlineView = TextView(ctx).apply {
        setTextColor(AndroidColor.WHITE)
        textSize = 14f
        setTypeface(null, Typeface.BOLD)
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
    }
    textColumn.addView(headlineView)
    nativeView.headlineView = headlineView

    val bodyView = TextView(ctx).apply {
        setTextColor(AndroidColor.LTGRAY)
        textSize = 11f
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
    }
    textColumn.addView(bodyView)
    nativeView.bodyView = bodyView

    footerLayout.addView(textColumn)

    val ctaDrawable = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#DFFF00"))
        cornerRadius = 10.dpToPx(ctx).toFloat()
    }
    val ctaView = TextView(ctx).apply {
        text = nativeAd.callToAction ?: "Open"
        setTextColor(AndroidColor.parseColor("#0B0C10"))
        textSize = 11f
        setTypeface(null, Typeface.BOLD)
        background = ctaDrawable
        gravity = Gravity.CENTER
        setPadding(14.dpToPx(ctx), 8.dpToPx(ctx), 14.dpToPx(ctx), 8.dpToPx(ctx))
    }
    footerLayout.addView(ctaView)
    nativeView.callToActionView = ctaView

    rootLayout.addView(footerLayout)

    headlineView.text = nativeAd.headline ?: "Promoted Partner"
    bodyView.text = nativeAd.body ?: nativeAd.advertiser ?: "Featured offer"
    populateIcon(iconView, nativeAd)

    nativeView.addView(rootLayout)
    nativeView.registerNativeAd(nativeAd, mediaView)
}
