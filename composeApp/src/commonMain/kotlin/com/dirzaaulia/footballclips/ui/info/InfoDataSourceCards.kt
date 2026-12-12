package com.dirzaaulia.footballclips.ui.info

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp

@Composable
internal fun DataSourceCard(
    initialExpanded: Boolean,
    modifier: Modifier = Modifier
) {
    CollapsibleInfoCard(
        title = "Data Source",
        icon = Icons.Default.Storage,
        initialExpanded = initialExpanded,
        modifier = modifier
    ) {
        val linkColor = MaterialTheme.colorScheme.primary

        val annotatedString = buildAnnotatedString {
            append("All football match highlights are embedded from public league, club, and broadcast channels on ")
            withLink(LinkAnnotation.Url("https://www.youtube.com/t/terms")) {
                withStyle(
                    style = SpanStyle(
                        color = linkColor,
                        fontWeight = FontWeight.ExtraBold,
                        textDecoration = TextDecoration.Underline,
                    ),
                ) {
                    append("YouTube")
                }
            }
            append(" in compliance with YouTube API Services. Fixtures, live scores, and tables are powered by ")
            withLink(LinkAnnotation.Url("https://www.espn.com/soccer")) {
                withStyle(
                    style = SpanStyle(
                        color = linkColor,
                        fontWeight = FontWeight.ExtraBold,
                        textDecoration = TextDecoration.Underline,
                    ),
                ) {
                    append("ESPN")
                }
            }
            append(". Team crests and competition emblems are delivered via media CDN assets.")
        }

        Text(
            text = annotatedString,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
    }
}

@Composable
internal fun AccountPurchasesCard(
    initialExpanded: Boolean,
    modifier: Modifier = Modifier
) {
    CollapsibleInfoCard(
        title = "Account & Purchases",
        icon = Icons.Default.AccountCircle,
        initialExpanded = initialExpanded,
        modifier = modifier
    ) {
        Text(
            text = "Signing in links your Premium ad-free access across devices. We do not collect, store, or sell any personal information. If you have previously purchased Premium on another device, sign in with the same account to restore your access.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
        Spacer(modifier = Modifier.height(10.dp))
        Text(
            text = "• Purchases are tied to your store account (Google Play) and linked to your Football Highlights & Clips account upon login. If your status doesn't update automatically, the Restore button on Android will manually verify your previous transactions.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}
