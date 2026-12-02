package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import com.dirzaaulia.footballclips.data.notification.rememberNotificationPermissionState
import com.dirzaaulia.footballclips.ui.components.notification.NotificationPermissionBottomSheet

@Composable
internal fun OnboardingNotificationPrompt(
    visible: Boolean,
    onDismiss: () -> Unit,
) {
    val permissionState = rememberNotificationPermissionState()

    LaunchedEffect(visible, permissionState.hasPermission) {
        if (visible && permissionState.hasPermission) {
            onDismiss()
        }
    }

    NotificationPermissionBottomSheet(
        isVisible = visible && !permissionState.hasPermission,
        isPermanentlyDenied = permissionState.isPermanentlyDenied,
        onConfirm = {
            permissionState.launchPermissionRequest()
            onDismiss()
        },
        onDismiss = onDismiss,
        onOpenSettings = {
            permissionState.openSettings()
            onDismiss()
        },
    )
}
