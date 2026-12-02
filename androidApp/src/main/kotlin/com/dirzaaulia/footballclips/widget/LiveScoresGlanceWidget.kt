package com.dirzaaulia.footballclips.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.GlanceTheme
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.dirzaaulia.footballclips.MainActivity
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray

internal data class WidgetMatchRecord(
    val id: Long = 0L,
    val competitionId: String = "",
    val homeTeamName: String = "",
    val awayTeamName: String = "",
    val homeScore: Int? = null,
    val awayScore: Int? = null,
    val status: String = "TIMED",
    val displayClock: String? = null,
)

internal data class WidgetRowModel(
    val leagueCode: String,
    val matchupText: String,
    val scoreText: String,
    val badgeText: String,
    val isLive: Boolean,
)

internal fun formatWidgetMatchRow(match: WidgetMatchRecord): WidgetRowModel {
    val normStatus = match.status.uppercase().replace(" ", "_")
    val isLive = normStatus in setOf("IN_PLAY", "PAUSED", "LIVE")
    val badge = when {
        isLive -> match.displayClock?.takeIf { it.isNotBlank() } ?: "LIVE"
        normStatus == "FINISHED" -> "FT"
        else -> "UPCOMING"
    }
    val score = if (match.homeScore != null && match.awayScore != null) {
        "${match.homeScore} - ${match.awayScore}"
    } else {
        "vs"
    }
    return WidgetRowModel(
        leagueCode = match.competitionId.ifBlank { "FC" },
        matchupText = "${match.homeTeamName.take(12)} v ${match.awayTeamName.take(12)}",
        scoreText = score,
        badgeText = badge,
        isLive = isLive,
    )
}

internal fun parseWidgetMatchRecords(rawJson: String): List<WidgetMatchRecord> {
    val arr = JSONArray(rawJson)
    return buildList(arr.length()) {
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            add(
                WidgetMatchRecord(
                    id = obj.optLong("id", 0L),
                    competitionId = obj.optString("competition_id", ""),
                    homeTeamName = obj.optString("home_team_name", ""),
                    awayTeamName = obj.optString("away_team_name", ""),
                    homeScore = if (obj.isNull("home_score")) null else obj.optInt("home_score"),
                    awayScore = if (obj.isNull("away_score")) null else obj.optInt("away_score"),
                    status = obj.optString("status", "TIMED"),
                    displayClock = if (obj.isNull("display_clock")) null else obj.optString("display_clock", ""),
                ),
            )
        }
    }
}

class LiveScoresGlanceWidget : GlanceAppWidget() {

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val rows = fetchRecentMatchRows()
        provideContent {
            GlanceTheme {
                WidgetSurface(rows = rows)
            }
        }
    }

    private suspend fun fetchRecentMatchRows(): List<WidgetRowModel> = withContext(Dispatchers.IO) {
        runCatching {
            val base = DatabaseConstants.DATABASE_URL.trimEnd('/')
            val query = "select=id,competition_id,home_team_name,away_team_name,home_score,away_score,status,display_clock&order=utc_date.desc&limit=5"
            val conn = (URL("$base/matches?$query").openConnection() as HttpURLConnection).apply {
                connectTimeout = 4_000
                readTimeout = 4_000
                requestMethod = "GET"
                setRequestProperty("Accept", "application/json")
            }
            val raw = conn.inputStream.bufferedReader().use { it.readText() }
            parseWidgetMatchRecords(raw).map(::formatWidgetMatchRow)
        }.getOrDefault(emptyList())
    }
}

@Composable
private fun WidgetSurface(rows: List<WidgetRowModel>) {
    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .background(ColorProvider(Color(0xFF0B0C10)))
            .clickable(actionStartActivity<MainActivity>())
            .padding(12.dp),
    ) {
        Row(
            modifier = GlanceModifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "FOOTBALLCLIPS LIVE",
                style = TextStyle(color = ColorProvider(Color(0xFFDFFF00)), fontSize = 11.sp, fontWeight = FontWeight.Bold),
            )
        }
        Spacer(modifier = GlanceModifier.height(6.dp))
        if (rows.isEmpty()) {
            Text(
                text = "Tap to open live scores & tactical radar",
                style = TextStyle(color = ColorProvider(Color(0xFFCBD5E1)), fontSize = 11.sp),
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
    Row(
        modifier = GlanceModifier.fillMaxWidth().padding(vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = "${row.leagueCode}  ",
            style = TextStyle(color = ColorProvider(Color(0xFF94A3B8)), fontSize = 10.sp, fontWeight = FontWeight.Bold),
        )
        Text(
            text = row.matchupText,
            style = TextStyle(color = ColorProvider(Color.White), fontSize = 11.sp, fontWeight = FontWeight.Medium),
            modifier = GlanceModifier.defaultWeight(),
        )
        Text(
            text = "${row.scoreText}  ${row.badgeText}",
            style = TextStyle(
                color = ColorProvider(if (row.isLive) Color(0xFFDFFF00) else Color(0xFF38BDF8)),
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
            ),
        )
    }
}
