package com.dirzaaulia.footballclips.widget

import android.content.Context
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver

class LiveScoresWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = LiveScoresGlanceWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        runCatching {
            LiveScoresWidgetRefreshWorker.enqueuePeriodic(context)
        }
    }
}
