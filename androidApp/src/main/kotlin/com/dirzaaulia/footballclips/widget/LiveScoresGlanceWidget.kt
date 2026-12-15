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
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

private const val COLOR_SURFACE_DAY = 0xFFF8FAFC
private const val COLOR_SURFACE_NIGHT = 0xFF0B0C10
private const val COLOR_ACCENT_DAY = 0xFF1E293B
private const val COLOR_VOLT = 0xFFDFFF00
private const val COLOR_MUTED_DAY = 0xFF475569
private const val COLOR_MUTED_NIGHT = 0xFFCBD5E1
private const val COLOR_LEAGUE_DAY = 0xFF64748B
private const val COLOR_LEAGUE_NIGHT = 0xFF94A3B8
private const val COLOR_TEAM_DAY = 0xFF0F172A
private const val COLOR_LIVE_DAY = 0xFF15803D
private const val COLOR_FINISHED_DAY = 0xFF0369A1
private const val COLOR_FINISHED_NIGHT = 0xFF38BDF8
private const val COMPACT_HEIGHT_DP = 160
private const val COMPACT_ROW_LIMIT = 3
private const val NETWORK_TIMEOUT_MS = 4_000
private const val FETCH_WINDOW_SIZE = 15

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
            val maxRows = if (LocalSize.current.height < COMPACT_HEIGHT_DP.dp) COMPACT_ROW_LIMIT else DEFAULT_WIDGET_ROW_LIMIT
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
                "&status=in.(IN_PLAY,PAUSED,FINISHED)&order=utc_date.desc&limit=$FETCH_WINDOW_SIZE"
            conn = (URL("$base/rest/v1/matches?$query").openConnection() as HttpURLConnection).apply {
                connectTimeout = NETWORK_TIMEOUT_MS
                readTimeout = NETWORK_TIMEOUT_MS
                requestMethod = "GET"
                setRequestProperty("Accept", "application/json")
            }
            if (conn.responseCode in HttpURLConnection.HTTP_OK until HttpURLConnection.HTTP_MULT_CHOICE) {
                conn.inputStream.bufferedReader().use { it.readText() }
            } else {
                null
            }
        } catch (_: IOException) {
            null
        } finally {
            conn?.disconnect()
        }
    }
}

@Composable
private fun WidgetSurface(rows: List<WidgetRowModel>) {
    val bgColor = ColorProvider(day = Color(COLOR_SURFACE_DAY), night = Color(COLOR_SURFACE_NIGHT))
    val accentColor = ColorProvider(day = Color(COLOR_ACCENT_DAY), night = Color(COLOR_VOLT))
    val emptyTextColor = ColorProvider(day = Color(COLOR_MUTED_DAY), night = Color(COLOR_MUTED_NIGHT))
    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .background(bgColor)
            .clickable(actionStartActivity<MainActivity>())
            .padding(12.dp),
    ) {
        Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = "FC LIVE",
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
    val leagueColor = ColorProvider(day = Color(COLOR_LEAGUE_DAY), night = Color(COLOR_LEAGUE_NIGHT))
    val teamColor = ColorProvider(day = Color(COLOR_TEAM_DAY), night = Color.White)
    val badgeColor = if (row.isLive) {
        ColorProvider(day = Color(COLOR_LIVE_DAY), night = Color(COLOR_VOLT))
    } else {
        ColorProvider(day = Color(COLOR_FINISHED_DAY), night = Color(COLOR_FINISHED_NIGHT))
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
        Text(text = "${row.leagueCode}  ", style = TextStyle(color = leagueColor, fontSize = 11.sp, fontWeight = FontWeight.Bold))
        Text(
            text = row.matchupText,
            style = TextStyle(color = teamColor, fontSize = 11.sp, fontWeight = FontWeight.Medium),
            modifier = GlanceModifier.defaultWeight(),
        )
        Text(text = "${row.scoreText}  ${row.badgeText}", style = TextStyle(color = badgeColor, fontSize = 11.sp, fontWeight = FontWeight.Bold))
    }
}
