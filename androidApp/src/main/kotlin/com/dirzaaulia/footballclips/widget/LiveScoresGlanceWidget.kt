package com.dirzaaulia.footballclips.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.GlanceTheme
import androidx.glance.LocalContext
import androidx.glance.LocalSize
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.currentState
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.state.GlanceStateDefinition
import androidx.glance.state.PreferencesGlanceStateDefinition
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import com.dirzaaulia.footballclips.MainActivity
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL

private val WIDGET_CACHE_KEY = stringPreferencesKey("cached_matches_json")
private val COMPACT_WIDGET_SIZE = DpSize(180.dp, 110.dp)
private val MEDIUM_WIDGET_SIZE = DpSize(250.dp, 180.dp)
private val EXPANDED_WIDGET_SIZE = DpSize(300.dp, 260.dp)

class LiveScoresGlanceWidget : GlanceAppWidget() {

    override val stateDefinition: GlanceStateDefinition<*> = PreferencesGlanceStateDefinition

    override val sizeMode: SizeMode = SizeMode.Responsive(
        setOf(COMPACT_WIDGET_SIZE, MEDIUM_WIDGET_SIZE, EXPANDED_WIDGET_SIZE),
    )

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val freshJson = fetchMatchesJson()
        if (!freshJson.isNullOrBlank()) {
            runCatching {
                updateAppWidgetState(context, id) { prefs ->
                    prefs[WIDGET_CACHE_KEY] = freshJson
                }
            }
        }
        provideContent {
            val prefs = currentState<Preferences>()
            val effectiveJson = freshJson?.takeIf { it.isNotBlank() } ?: prefs[WIDGET_CACHE_KEY].orEmpty()
            val maxRows = if (LocalSize.current.height < 160.dp) 3 else 5
            val rows = buildSortedWidgetRows(effectiveJson, limit = maxRows)
            GlanceTheme {
                WidgetSurface(rows = rows)
            }
        }
    }

    private suspend fun fetchMatchesJson(): String? = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val base = DatabaseConstants.DATABASE_URL.trimEnd('/')
            val query = "select=id,competition_id,home_team_name,away_team_name,home_score,away_score,status,display_clock" +
                "&status=in.(IN_PLAY,PAUSED,FINISHED)&order=utc_date.desc&limit=5"
            conn = (URL("$base/rest/v1/matches?$query").openConnection() as HttpURLConnection).apply {
                connectTimeout = 4_000
                readTimeout = 4_000
                requestMethod = "GET"
                setRequestProperty("Accept", "application/json")
            }
            if (conn.responseCode in 200..299) {
                conn.inputStream.bufferedReader().use { it.readText() }
            } else {
                null
            }
        } catch (_: Throwable) {
            null
        } finally {
            conn?.disconnect()
        }
    }
}

@Composable
private fun WidgetSurface(rows: List<WidgetRowModel>) {
    val bgColor = ColorProvider(day = Color(0xFFF8FAFC), night = Color(0xFF0B0C10))
    val accentColor = ColorProvider(day = Color(0xFF1E293B), night = Color(0xFFDFFF00))
    val emptyTextColor = ColorProvider(day = Color(0xFF475569), night = Color(0xFFCBD5E1))
    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .background(bgColor)
            .clickable(actionStartActivity<MainActivity>())
            .padding(12.dp),
    ) {
        Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = "FOOTBALLCLIPS LIVE",
                style = TextStyle(color = accentColor, fontSize = 11.sp, fontWeight = FontWeight.Bold),
            )
        }
        Spacer(modifier = GlanceModifier.height(6.dp))
        if (rows.isEmpty()) {
            Text(
                text = "Tap to open live scores & tactical radar",
                style = TextStyle(color = emptyTextColor, fontSize = 11.sp),
            )
        } else {
            rows.forEach { row ->
                WidgetMatchRow(row = row)
                Spacer(modifier = GlanceModifier.height(4.dp))
            }
        }
    }
}

@Composable
private fun WidgetMatchRow(row: WidgetRowModel) {
    val context = LocalContext.current
    val leagueColor = ColorProvider(day = Color(0xFF64748B), night = Color(0xFF94A3B8))
    val teamColor = ColorProvider(day = Color(0xFF0F172A), night = Color.White)
    val badgeColor = if (row.isLive) {
        ColorProvider(day = Color(0xFF15803D), night = Color(0xFFDFFF00))
    } else {
        ColorProvider(day = Color(0xFF0369A1), night = Color(0xFF38BDF8))
    }
    val rowClick = if (row.matchId > 0L) {
        actionStartActivity(
            Intent(Intent.ACTION_VIEW, Uri.parse("drzfc://match/${row.matchId}"))
                .setPackage(context.packageName),
        )
    } else {
        actionStartActivity<MainActivity>()
    }
    Row(
        modifier = GlanceModifier.fillMaxWidth().clickable(rowClick).padding(vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text = "${row.leagueCode}  ", style = TextStyle(color = leagueColor, fontSize = 10.sp, fontWeight = FontWeight.Bold))
        Text(
            text = row.matchupText,
            style = TextStyle(color = teamColor, fontSize = 11.sp, fontWeight = FontWeight.Medium),
            modifier = GlanceModifier.defaultWeight(),
        )
        Text(text = "${row.scoreText}  ${row.badgeText}", style = TextStyle(color = badgeColor, fontSize = 11.sp, fontWeight = FontWeight.Bold))
    }
}
