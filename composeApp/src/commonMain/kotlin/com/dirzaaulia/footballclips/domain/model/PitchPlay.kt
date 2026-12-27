package com.dirzaaulia.footballclips.domain.model

data class PitchPlay(
    val id: String,
    val clock: String,
    val period: Int = 1,
    val type: String,
    val typeText: String,
    val text: String,
    val teamName: String? = null,
    val player: String? = null,
    val assistPlayer: String? = null,
    val side: String? = null,
    val xPercent: Float? = null,
    val yPercent: Float? = null,
    val targetXPercent: Float? = null,
    val targetYPercent: Float? = null,
) {
    val isGoal: Boolean
        get() {
            val label = "$type $typeText".lowercase()
            if (label.contains("goal kick") || label.contains("goalkeeper")) return false
            return label.contains("goal") && !label.contains("kick")
        }

    val isShot: Boolean
        get() {
            val label = "$type $typeText".lowercase()
            if (label.contains("goal kick") || label.contains("goalkeeper")) return false
            return label.contains("shot") || label.contains("attempt")
        }

    val isCorner: Boolean
        get() = type.contains("corner", ignoreCase = true) || typeText.contains("corner", ignoreCase = true)

    val isFoul: Boolean
        get() = type.contains("foul", ignoreCase = true) || typeText.contains("foul", ignoreCase = true)

    val isCard: Boolean
        get() = type.contains("card", ignoreCase = true) || typeText.contains("card", ignoreCase = true)

    val isSub: Boolean
        get() = type.contains("sub", ignoreCase = true) || typeText.contains("sub", ignoreCase = true)
}
