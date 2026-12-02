package com.dirzaaulia.footballclips.ui.components.paywall

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.theme.VoltLime

@Composable
internal fun PaywallTierSelector(
    packages: List<OfferingPackageOption>,
    selectedId: String,
    onSelect: (OfferingPackageOption) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (packages.size <= 1) return
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        packages.forEach { option ->
            val selected = option.id == selectedId
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = if (selected) VoltLime.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant,
                border = BorderStroke(
                    width = if (selected) 1.5.dp else 1.dp,
                    color = if (selected) VoltLime else MaterialTheme.colorScheme.outline.copy(alpha = 0.35f),
                ),
                modifier = Modifier.fillMaxWidth().clickable { onSelect(option) },
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = option.label,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        option.badge?.let { badge ->
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = VoltLime.copy(alpha = 0.2f),
                            ) {
                                Text(
                                    text = badge,
                                    color = VoltLime,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                )
                            }
                        }
                    }
                    Text(
                        text = option.price,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 13.sp,
                        color = if (selected) VoltLime else MaterialTheme.colorScheme.onSurface,
                    )
                }
            }
        }
    }
}
