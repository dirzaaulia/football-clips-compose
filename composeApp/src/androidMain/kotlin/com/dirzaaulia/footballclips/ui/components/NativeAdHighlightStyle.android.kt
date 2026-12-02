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
        setBackgroundColor(AndroidColor.parseColor("#111318"))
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
        )
        minimumHeight = 120.dpToPx(ctx)
        minimumWidth = 120.dpToPx(ctx)
        imageScaleType = ImageView.ScaleType.FIT_CENTER
    }
    mediaView.mediaContent = nativeAd.mediaContent
    mediaContainer.addView(mediaView)
    rootLayout.addView(mediaContainer)

    val badgeDrawable = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#1C1E24"))
        setStroke(1.dpToPx(ctx), AndroidColor.parseColor("#DFFF00"))
        cornerRadius = 8.dpToPx(ctx).toFloat()
    }
    val adBadgeView = TextView(ctx).apply {
        text = "Sponsored"
        setTextColor(AndroidColor.parseColor("#DFFF00"))
        textSize = 9f
        setTypeface(null, Typeface.BOLD)
        background = badgeDrawable
        setPadding(6.dpToPx(ctx), 2.dpToPx(ctx), 6.dpToPx(ctx), 2.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply {
            setMargins(0, 0, 8.dpToPx(ctx), 0)
        }
    }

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
        layoutParams = LinearLayout.LayoutParams(28.dpToPx(ctx), 28.dpToPx(ctx)).apply {
            setMargins(0, 0, 10.dpToPx(ctx), 0)
        }
    }
    footerRow.addView(iconView)
    footerRow.addView(adBadgeView)
    nativeView.iconView = iconView

    val headlineView = TextView(ctx).apply {
        setTextColor(AndroidColor.WHITE)
        textSize = 13f
        setTypeface(null, Typeface.BOLD)
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            setMargins(0, 0, 10.dpToPx(ctx), 0)
        }
    }
    footerRow.addView(headlineView)
    nativeView.headlineView = headlineView

    val ctaBackground = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#DFFF00"))
        cornerRadius = 10.dpToPx(ctx).toFloat()
    }
    val ctaView = TextView(ctx).apply {
        setTextColor(AndroidColor.parseColor("#0B0C10"))
        textSize = 11f
        setTypeface(null, Typeface.BOLD)
        background = ctaBackground
        gravity = Gravity.CENTER
        setPadding(12.dpToPx(ctx), 6.dpToPx(ctx), 12.dpToPx(ctx), 6.dpToPx(ctx))
    }
    footerRow.addView(ctaView)
    nativeView.callToActionView = ctaView

    rootLayout.addView(footerRow)
    nativeView.addView(rootLayout)

    headlineView.text = nativeAd.headline
    ctaView.text = nativeAd.callToAction ?: "Open"
    populateIcon(iconView, nativeAd)

    nativeView.registerNativeAd(nativeAd, mediaView)
}
