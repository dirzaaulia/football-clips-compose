package com.dirzaaulia.footballclips.update

import android.app.Activity
import android.util.Log
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability

data class AppUpdateMetadata(
    val availability: Int,
    val updatePriority: Int,
    val stalenessDays: Int?,
    val installStatus: Int,
    val isImmediateAllowed: Boolean,
    val isFlexibleAllowed: Boolean,
)

interface AppUpdateGateway {
    fun fetchAppUpdateInfo(onSuccess: (AppUpdateMetadata, Any?) -> Unit, onFailure: (Exception) -> Unit)

    fun startUpdateFlow(
        rawInfo: Any,
        updateType: Int,
        launcher: ActivityResultLauncher<IntentSenderRequest>,
    ): Boolean

    fun registerInstallListener(listener: InstallStateUpdatedListener)

    fun unregisterInstallListener(listener: InstallStateUpdatedListener)

    fun completeUpdate()
}

private class PlayAppUpdateGateway(
    private val activity: Activity,
) : AppUpdateGateway {
    private val manager: AppUpdateManager = AppUpdateManagerFactory.create(activity)

    override fun fetchAppUpdateInfo(
        onSuccess: (AppUpdateMetadata, Any?) -> Unit,
        onFailure: (Exception) -> Unit,
    ) {
        manager.appUpdateInfo
            .addOnSuccessListener { info: AppUpdateInfo ->
                val metadata = AppUpdateMetadata(
                    availability = info.updateAvailability(),
                    updatePriority = info.updatePriority(),
                    stalenessDays = info.clientVersionStalenessDays(),
                    installStatus = info.installStatus(),
                    isImmediateAllowed = info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE),
                    isFlexibleAllowed = info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE),
                )
                onSuccess(metadata, info)
            }
            .addOnFailureListener(onFailure)
    }

    override fun startUpdateFlow(
        rawInfo: Any,
        updateType: Int,
        launcher: ActivityResultLauncher<IntentSenderRequest>,
    ): Boolean {
        val info = rawInfo as? AppUpdateInfo ?: return false
        return manager.startUpdateFlowForResult(
            info,
            launcher,
            AppUpdateOptions.newBuilder(updateType).build(),
        )
    }

    override fun registerInstallListener(listener: InstallStateUpdatedListener) {
        manager.registerListener(listener)
    }

    override fun unregisterInstallListener(listener: InstallStateUpdatedListener) {
        manager.unregisterListener(listener)
    }

    override fun completeUpdate() {
        manager.completeUpdate()
    }
}

class InAppUpdateManager(
    activity: Activity,
    private val gateway: AppUpdateGateway = PlayAppUpdateGateway(activity),
) {
    private var installStateListener: InstallStateUpdatedListener? = null
    private var onMandatoryUpdateCancelled: (() -> Unit)? = null
    private var onFlexibleDownloadComplete: (() -> Unit)? = null
    private var activeUpdateType: Int? = null

    fun checkForAppUpdate(
        updateLauncher: ActivityResultLauncher<IntentSenderRequest>,
        onFlexibleDownloadComplete: (() -> Unit)? = null,
        onMandatoryUpdateCancelled: (() -> Unit)? = null,
    ) {
        this.onFlexibleDownloadComplete = onFlexibleDownloadComplete
        this.onMandatoryUpdateCancelled = onMandatoryUpdateCancelled
        gateway.fetchAppUpdateInfo(
            onSuccess = { metadata, rawInfo ->
                handleUpdateMetadata(
                    metadata = metadata,
                    rawInfo = rawInfo,
                    updateLauncher = updateLauncher,
                    onFlexibleDownloadComplete = onFlexibleDownloadComplete,
                )
            },
            onFailure = { err ->
                Log.w("InAppUpdate", "Update check failed: ${err.message}")
            },
        )
    }

    private fun handleUpdateMetadata(
        metadata: AppUpdateMetadata,
        rawInfo: Any?,
        updateLauncher: ActivityResultLauncher<IntentSenderRequest>,
        onFlexibleDownloadComplete: (() -> Unit)?,
    ) {
        val effectiveType = effectiveUpdateType(metadata)
        if (effectiveType != null && rawInfo != null) {
            activeUpdateType = effectiveType
            if (effectiveType == AppUpdateType.FLEXIBLE) {
                registerFlexibleListener(onFlexibleDownloadComplete)
            }
            gateway.startUpdateFlow(rawInfo, effectiveType, updateLauncher)
        }
    }

    private fun effectiveUpdateType(metadata: AppUpdateMetadata): Int? {
        if (metadata.availability != UpdateAvailability.UPDATE_AVAILABLE) return null
        val requestedType = resolveUpdateType(metadata.updatePriority, metadata.stalenessDays)
        return when {
            requestedType == AppUpdateType.IMMEDIATE && metadata.isImmediateAllowed -> AppUpdateType.IMMEDIATE
            requestedType == AppUpdateType.FLEXIBLE && metadata.isFlexibleAllowed -> AppUpdateType.FLEXIBLE
            requestedType == AppUpdateType.IMMEDIATE && metadata.isFlexibleAllowed -> AppUpdateType.FLEXIBLE
            else -> null
        }
    }

    fun onResumeCheck(
        updateLauncher: ActivityResultLauncher<IntentSenderRequest>,
        onFlexibleDownloadComplete: (() -> Unit)? = this.onFlexibleDownloadComplete,
    ) {
        gateway.fetchAppUpdateInfo(
            onSuccess = { metadata, rawInfo ->
                if (metadata.installStatus == InstallStatus.DOWNLOADED) {
                    onFlexibleDownloadComplete?.invoke()
                } else if (
                    metadata.availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS &&
                    rawInfo != null
                ) {
                    activeUpdateType = AppUpdateType.IMMEDIATE
                    gateway.startUpdateFlow(rawInfo, AppUpdateType.IMMEDIATE, updateLauncher)
                }
            },
            onFailure = {},
        )
    }

    fun onActivityResult(resultCode: Int) {
        if (activeUpdateType == AppUpdateType.IMMEDIATE && resultCode != Activity.RESULT_OK) {
            onMandatoryUpdateCancelled?.invoke()
        }
    }

    fun completeFlexibleUpdate() {
        gateway.completeUpdate()
    }

    fun onDestroy() {
        installStateListener?.let {
            gateway.unregisterInstallListener(it)
            installStateListener = null
        }
    }

    private fun registerFlexibleListener(onComplete: (() -> Unit)?) {
        installStateListener?.let { gateway.unregisterInstallListener(it) }
        val listener = InstallStateUpdatedListener { state ->
            if (state.installStatus() == InstallStatus.DOWNLOADED) {
                onComplete?.invoke()
            }
        }
        installStateListener = listener
        gateway.registerInstallListener(listener)
    }

    companion object {
        private const val ESCALATION_STALENESS_DAYS = 14
        private const val PRIORITY_IMMEDIATE = 4
        private const val PRIORITY_IMPORTANT = 3
        private const val PRIORITY_STANDARD = 2

        fun resolveUpdateType(priority: Int, stalenessDays: Int?): Int? = when {
            priority >= PRIORITY_IMMEDIATE -> AppUpdateType.IMMEDIATE
            priority == PRIORITY_IMPORTANT && (stalenessDays ?: 0) >= ESCALATION_STALENESS_DAYS -> AppUpdateType.IMMEDIATE
            priority in PRIORITY_STANDARD..PRIORITY_IMPORTANT -> AppUpdateType.FLEXIBLE
            else -> null
        }
    }
}
