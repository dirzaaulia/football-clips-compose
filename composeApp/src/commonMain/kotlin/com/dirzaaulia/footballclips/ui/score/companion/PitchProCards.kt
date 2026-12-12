package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PassLinkDto
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.data.model.remote.PlayerRatingDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.ui.theme.AppBrand

internal fun resolveRatingColors(rating: Double): Pair<Color, Color> = when {
    rating >= 8.0 -> Color(0xFF10B981) to Color(0xFF042F1E)
    rating >= 7.0 -> Color(0xFF38BDF8) to Color(0xFF082F49)
    rating >= 6.0 -> Color(0xFFF59E0B) to Color(0xFF451A03)
    else -> Color(0xFFFF2E4D) to Color.White
}

@Composable
internal fun PitchRatingPill(
    rating: Double,
    modifier: Modifier = Modifier,
) {
    val (bg, fg) = resolveRatingColors(rating)
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = bg,
        modifier = modifier,
    ) {
        Text(
            text = formatOneDecimal(rating),
            color = fg,
            fontSize = 11.sp,
            fontWeight = FontWeight.Black,
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun PitchGoalmouthHudCard(
    shot: ShotEventDto,
    homeColor: Color,
    awayColor: Color,
) {
    val accent = when {
        shot.isGoal -> Color(0xFFDFFF00)
        shot.side == "away" -> awayColor
        else -> homeColor
    }
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.4f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(
                    text = "${shot.clock.ifBlank { "${shot.minute}'" }}  ${shot.player.ifBlank { shot.teamName }}",
                    color = Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Text(
                    text = "${formatOneDecimal(shot.xg)} xG",
                    color = accent,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                )
            }
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                HudTagChip(shot.outcome.replace('_', ' ').uppercase().ifBlank { if (shot.isGoal) "GOAL" else "SHOT" })
                HudTagChip(shot.bodyPart.replace('_', ' ').uppercase())
                shot.assist?.takeIf { it.isNotBlank() }?.let { HudTagChip("AST: $it") }
            }
        }
    }
}

@Composable
private fun HudTagChip(text: String) {
    Surface(shape = RoundedCornerShape(4.dp), color = Color(0xFF151820)) {
        Text(
            text = text,
            color = Color(0xFFCBD5E1),
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun PitchPassNodeDetailCard(
    node: PassNodeDto,
    links: List<PassLinkDto>,
    rating: PlayerRatingDto?,
) {
    val topPartner = links
        .filter { it.fromId == node.id || it.toId == node.id }
        .maxByOrNull { it.count }
        ?.let { if (it.fromId == node.id) "${it.toName} (${it.count})" else "${it.fromName} (${it.count})" }
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C),
        border = BorderStroke(1.dp, Color(0xFF38BDF8).copy(alpha = 0.35f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = listOfNotNull(node.jersey?.let { "#$it" }, node.name).joinToString(" "),
                    color = Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    modifier = Modifier.weight(1f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                rating?.let { PitchRatingPill(rating = it.rating) }
            }
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                HudTagChip("${node.touches} TOUCHES")
                HudTagChip("${formatOneDecimal(node.avgXgChain)} xG CHAIN")
                topPartner?.let { HudTagChip("TOP LINK: $it") }
            }
        }
    }
}

@Composable
internal fun PitchProLabLockedNotice(
    onClick: (() -> Unit)? = null,
) {
    Surface(
        onClick = { onClick?.invoke() },
        enabled = onClick != null,
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C),
        border = BorderStroke(1.dp, Color(0xFFDFFF00).copy(alpha = 0.28f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(
                text = "PRO TACTICAL LAB — PRO LIFETIME",
                color = Color(0xFFDFFF00),
                fontSize = 11.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.6.sp,
            )
            Text(
                text = "Unlock Cumulative xG Race & Finishing Efficiency, 3-Lane Attacking Channels & Zone 14 Overload, Pass Network Top 3 Combos, Real Gaussian Heatmap + MOTM Duel & Coach Dossier with ${AppBrand.PRO_NAME} Lifetime.",
                color = Color(0xFF94A3B8),
                fontSize = 11.sp,
                lineHeight = 14.sp,
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun PitchProLabDepthStrip(
    tactics: MatchTacticsDto,
    passSide: String,
) {
    val links = if (passSide == "away") tactics.passNetwork.away.links else tactics.passNetwork.home.links
    val topCombos = links.sortedByDescending { it.count }.take(3)
    val motmDuel = tactics.playerRatings.sortedByDescending { it.rating }.take(2)
    val totalXg = formatOneDecimal(tactics.xgSummary.home + tactics.xgSummary.away)
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C),
        border = BorderStroke(1.dp, Color(0xFFDFFF00).copy(alpha = 0.22f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                text = "PRO TACTICAL LAB",
                color = Color(0xFFDFFF00),
                fontSize = 11.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.6.sp,
            )
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                HudTagChip("xG RACE: $totalXg TOTAL")
                if (tactics.zoneControl.available) {
                    HudTagChip("FIELD TILT: ${tactics.zoneControl.fieldTiltHomePct.toInt()}%")
                }
                if (motmDuel.size >= 2) {
                    HudTagChip("MOTM DUEL: ${motmDuel[0].name.substringAfterLast(' ')} vs ${motmDuel[1].name.substringAfterLast(' ')}")
                }
                topCombos.forEach { link ->
                    HudTagChip("${link.fromName.substringAfterLast(' ')}->${link.toName.substringAfterLast(' ')} (${link.count})")
                }
            }
        }
    }
}
