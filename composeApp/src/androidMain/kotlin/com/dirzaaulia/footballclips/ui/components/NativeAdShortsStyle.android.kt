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

internal fun createShortsAdView(ctx: Context, nativeView: NativeAdView, nativeAd: NativeAd) {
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
        setBackgroundColor(AndroidColor.parseColor("#050608"))
    }

    val mediaContainer = FrameLayout(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            0,
            1f,
        )
        minimumHeight = 120.dpToPx(ctx)
        minimumWidth = 120.dpToPx(ctx)
        setBackgroundColor(AndroidColor.parseColor("#050608"))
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

    val footerCard = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(AndroidColor.parseColor("#111318"))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        )
        setPadding(16.dpToPx(ctx), 14.dpToPx(ctx), 16.dpToPx(ctx), 96.dpToPx(ctx))
    }

    val badgeDrawable = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#1C1E24"))
        setStroke(1.dpToPx(ctx), AndroidColor.parseColor("#DFFF00"))
        cornerRadius = 10.dpToPx(ctx).toFloat()
    }
    val adBadgeView = TextView(ctx).apply {
        text = "Sponsored"
        setTextColor(AndroidColor.parseColor("#DFFF00"))
        textSize = 10f
        setTypeface(null, Typeface.BOLD)
        background = badgeDrawable
        setPadding(8.dpToPx(ctx), 3.dpToPx(ctx), 8.dpToPx(ctx), 3.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply {
            setMargins(0, 0, 0, 10.dpToPx(ctx))
        }
    }
    footerCard.addView(adBadgeView)

    val infoRow = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply {
            setMargins(0, 0, 0, 12.dpToPx(ctx))
        }
    }

    val iconView = ImageView(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(44.dpToPx(ctx), 44.dpToPx(ctx)).apply {
            setMargins(0, 0, 12.dpToPx(ctx), 0)
        }
    }
    infoRow.addView(iconView)
    nativeView.iconView = iconView

    val textCol = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }

    val advertiserText = nativeAd.advertiser?.takeIf { it.isNotBlank() }
    if (advertiserText != null) {
        textCol.addView(
            TextView(ctx).apply {
                text = advertiserText
                setTextColor(AndroidColor.parseColor("#94A3B8"))
                textSize = 11f
                setTypeface(null, Typeface.BOLD)
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
            },
        )
    }

    val headlineView = TextView(ctx).apply {
        text = nativeAd.headline
        setTextColor(AndroidColor.WHITE)
        textSize = 16f
        setTypeface(null, Typeface.BOLD)
        maxLines = 2
        ellipsize = TextUtils.TruncateAt.END
    }
    textCol.addView(headlineView)
    nativeView.headlineView = headlineView

    val bodyView = TextView(ctx).apply {
        text = nativeAd.body ?: ""
        setTextColor(AndroidColor.parseColor("#CBD5E1"))
        textSize = 13f
        maxLines = 2
        ellipsize = TextUtils.TruncateAt.END
        setPadding(0, 3.dpToPx(ctx), 0, 0)
    }
    if (!nativeAd.body.isNullOrBlank()) {
        textCol.addView(bodyView)
        nativeView.bodyView = bodyView
    }

    infoRow.addView(textCol)
    footerCard.addView(infoRow)

    val ctaBg = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#DFFF00"))
        cornerRadius = 14.dpToPx(ctx).toFloat()
    }
    val ctaView = TextView(ctx).apply {
        text = nativeAd.callToAction ?: "Learn More"
        setTextColor(AndroidColor.parseColor("#0B0C10"))
        textSize = 14f
        setTypeface(null, Typeface.BOLD)
        background = ctaBg
        gravity = Gravity.CENTER
        setPadding(16.dpToPx(ctx), 13.dpToPx(ctx), 16.dpToPx(ctx), 13.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        )
    }
    footerCard.addView(ctaView)
    nativeView.callToActionView = ctaView

    rootLayout.addView(footerCard)
    nativeView.addView(rootLayout)

    populateIcon(iconView, nativeAd)
    nativeView.registerNativeAd(nativeAd, mediaView)
}
