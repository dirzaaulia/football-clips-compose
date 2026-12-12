package com.dirzaaulia.footballclips.ui.components.common

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.dirzaaulia.footballclips.util.toProxyUrl

private fun buildMonogramInitials(label: String?): String {
    val words = label.orEmpty()
        .split(' ', '-', '_')
        .map { word -> word.filter { it.isLetterOrDigit() } }
        .filter { it.isNotBlank() && !it.equals("FC", ignoreCase = true) && !it.equals("CF", ignoreCase = true) }
    return when {
        words.size >= 2 -> "${words[0].first()}${words[1].first()}".uppercase()
        words.size == 1 -> words[0].take(2).uppercase()
        else -> "FC"
    }
}

@Composable
fun GlassLogoBadge(
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(8.dp),
    contentPadding: Dp = 2.dp,
    content: @Composable BoxScope.() -> Unit,
) {
    val frostedGradient = Brush.verticalGradient(
        colors = listOf(
            Color.White.copy(alpha = 0.36f),
            Color.White.copy(alpha = 0.22f),
        ),
    )

    Box(
        modifier = modifier
            .clip(shape)
            .background(frostedGradient)
            .border(
                BorderStroke(
                    width = 1.dp,
                    color = Color.White.copy(alpha = 0.35f),
                ),
                shape = shape,
            )
            .padding(contentPadding),
        contentAlignment = Alignment.Center,
        content = content,
    )
}

@Composable
fun GlassLogoBadge(
    model: Any? = null,
    logoUrl: Any? = model,
    contentDescription: String? = null,
    modifier: Modifier = Modifier,
    size: Dp = 28.dp,
    padding: Dp = 2.dp,
    shape: Shape = RoundedCornerShape(8.dp),
) {
    val targetModel = logoUrl ?: model
    val rawString = targetModel as? String
    var loadFailed by remember(targetModel) { mutableStateOf(false) }
    val showFallback = targetModel == null || (rawString != null && rawString.isBlank()) || loadFailed

    GlassLogoBadge(
        modifier = modifier.size(size),
        shape = shape,
        contentPadding = padding,
    ) {
        if (showFallback) {
            ClubMonogramFallback(label = contentDescription, badgeSize = size)
        } else {
            AsyncImage(
                model = rawString?.toProxyUrl() ?: targetModel,
                contentDescription = contentDescription,
                onError = { loadFailed = true },
                modifier = Modifier.fillMaxSize(),
            )
        }
    }
}

@Composable
private fun ClubMonogramFallback(
    label: String?,
    badgeSize: Dp,
) {
    if (badgeSize < 34.dp) {
        Icon(
            imageVector = Icons.Default.Shield,
            contentDescription = label,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(badgeSize * 0.56f),
        )
    } else {
        Text(
            text = buildMonogramInitials(label),
            fontSize = 11.sp,
            fontWeight = FontWeight.ExtraBold,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
        )
    }
}
