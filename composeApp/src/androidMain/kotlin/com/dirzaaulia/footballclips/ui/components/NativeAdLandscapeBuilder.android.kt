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

internal fun createLandscapeHeroAdView(ctx: Context, nativeView: NativeAdView, nativeAd: NativeAd) {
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
        setBackgroundColor(AndroidColor.parseColor("#161618"))
        setPadding(10.dpToPx(ctx), 8.dpToPx(ctx), 12.dpToPx(ctx), 8.dpToPx(ctx))
    }

    val mediaContainer = FrameLayout(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(
            0,
            LinearLayout.LayoutParams.MATCH_PARENT,
            1.1f,
        ).apply {
            setMargins(0, 0, 12.dpToPx(ctx), 0)
        }
        minimumWidth = 120.dpToPx(ctx)
        minimumHeight = 120.dpToPx(ctx)
        setBackgroundColor(AndroidColor.parseColor("#0B0C10"))
    }

    val mediaView = MediaView(ctx).apply {
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT,
            Gravity.CENTER,
        )
        minimumWidth = 120.dpToPx(ctx)
        minimumHeight = 120.dpToPx(ctx)
        imageScaleType = ImageView.ScaleType.FIT_CENTER
    }
    mediaView.mediaContent = nativeAd.mediaContent
    mediaContainer.addView(mediaView)
    rootLayout.addView(mediaContainer)

    val infoColumn = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(
            0,
            LinearLayout.LayoutParams.WRAP_CONTENT,
            1f,
        )
    }

    val adBadgeDrawable = GradientDrawable().apply {
        setColor(AndroidColor.parseColor("#1C1E24"))
        setStroke(1.dpToPx(ctx), AndroidColor.parseColor("#D4AF37"))
        cornerRadius = 6.dpToPx(ctx).toFloat()
    }
    val adBadgeView = TextView(ctx).apply {
        text = "Ad"
        setTextColor(AndroidColor.parseColor("#D4AF37"))
        textSize = 11f
        setTypeface(null, Typeface.BOLD)
        background = adBadgeDrawable
        setPadding(8.dpToPx(ctx), 2.dpToPx(ctx), 8.dpToPx(ctx), 2.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply {
            setMargins(0, 0, 0, 6.dpToPx(ctx))
        }
    }
    infoColumn.addView(adBadgeView)

    val brandRow = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        )
    }

    val iconView = ImageView(ctx).apply {
        layoutParams = LinearLayout.LayoutParams(32.dpToPx(ctx), 32.dpToPx(ctx)).apply {
            setMargins(0, 0, 8.dpToPx(ctx), 0)
        }
    }
    brandRow.addView(iconView)
    nativeView.iconView = iconView

    val textColumn = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }

    val headlineView = TextView(ctx).apply {
        setTextColor(AndroidColor.WHITE)
        textSize = 13f
        setTypeface(null, Typeface.BOLD)
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
    }
    textColumn.addView(headlineView)
    nativeView.headlineView = headlineView

    val bodyView = TextView(ctx).apply {
        setTextColor(AndroidColor.LTGRAY)
        textSize = 11f
        maxLines = 2
        ellipsize = TextUtils.TruncateAt.END
    }
    textColumn.addView(bodyView)
    nativeView.bodyView = bodyView

    brandRow.addView(textColumn)
    infoColumn.addView(brandRow)

    val ctaDrawable = GradientDrawable().apply {
        setColor(AndroidColor.TRANSPARENT)
        setStroke(2, AndroidColor.parseColor("#D4AF37"))
        cornerRadius = 10.dpToPx(ctx).toFloat()
    }
    val ctaView = TextView(ctx).apply {
        text = nativeAd.callToAction ?: "Open"
        setTextColor(AndroidColor.parseColor("#D4AF37"))
        textSize = 11f
        setTypeface(null, Typeface.BOLD)
        background = ctaDrawable
        gravity = Gravity.CENTER
        setPadding(12.dpToPx(ctx), 5.dpToPx(ctx), 12.dpToPx(ctx), 5.dpToPx(ctx))
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply {
            setMargins(0, 8.dpToPx(ctx), 0, 0)
        }
    }
    infoColumn.addView(ctaView)
    nativeView.callToActionView = ctaView

    rootLayout.addView(infoColumn)

    headlineView.text = nativeAd.headline ?: "Promoted Partner"
    bodyView.text = nativeAd.body ?: nativeAd.advertiser ?: "Featured offer"
    populateIcon(iconView, nativeAd)

    nativeView.addView(rootLayout)
    nativeView.registerNativeAd(nativeAd, mediaView)
}
