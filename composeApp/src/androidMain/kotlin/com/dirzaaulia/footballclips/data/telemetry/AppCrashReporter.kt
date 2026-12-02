package com.dirzaaulia.footballclips.data.telemetry

import android.content.Context
import android.os.Build
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.isProductionBuild
import com.google.firebase.crashlytics.FirebaseCrashlytics
import io.ktor.client.HttpClient
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter
import java.net.HttpURLConnection
import java.net.URL

@Serializable
data class AppCrashPayload(
    @SerialName("device_id") val deviceId: String? = null,
    @SerialName("app_version") val appVersion: String,
    @SerialName("version_code") val versionCode: Long,
    val platform: String = "android",
    @SerialName("error_type") val errorType: String,
    @SerialName("error_message") val errorMessage: String,
    @SerialName("stack_trace") val stackTrace: String,
    @SerialName("device_model") val deviceModel: String,
    @SerialName("os_version") val osVersion: String,
)

object AppCrashReporter {
    private const val CRASH_FILE_NAME = "pending_crash_report.json"

    private val json = Json { ignoreUnknownKeys = true }
    private var scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var httpClient: HttpClient? = null
    private var crashFile: File? = null
    private var previousHandler: Thread.UncaughtExceptionHandler? = null
    private var installed = false

    internal var isProductionProvider: () -> Boolean = { isProductionBuild }
    internal var consentProvider: () -> Boolean = { ConsentController.canRequestAds.value }
    internal var apiBaseUrlProvider: () -> String = { DatabaseConstants.API_GATEWAY_URL }
    internal var crashlyticsRecorder: (Throwable) -> Unit = { throwable ->
        runCatching { FirebaseCrashlytics.getInstance().recordException(throwable) }
    }

    fun install(context: Context, client: HttpClient? = null) {
        val appContext = context.applicationContext
        crashFile = File(appContext.filesDir, CRASH_FILE_NAME)
        httpClient = client

        if (!installed) {
            installed = true
            previousHandler = Thread.getDefaultUncaughtExceptionHandler()
            Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
                handleUncaught(throwable)
                previousHandler?.uncaughtException(thread, throwable)
            }
            ConsentController.registerOnGrantedListener { flushPendingIfConsented() }
        }
        flushPendingIfConsented()
    }

    fun flushPendingIfConsented() {
        if (consentProvider()) {
            scope.launch { flushPendingCrash() }
        }
    }

    fun recordException(throwable: Throwable, customMessage: String? = null) {
        if (!consentProvider()) return
        crashlyticsRecorder(throwable)
        if (!isProductionProvider()) return
        val payload = buildPayload(throwable, customMessage)
        scope.launch { postCrashPayload(payload) }
    }

    internal suspend fun flushPendingCrash() {
        val file = crashFile ?: return
        if (!file.exists()) return
        if (!consentProvider()) return
        val payload = runCatching {
            json.decodeFromString(AppCrashPayload.serializer(), file.readText())
        }.getOrNull()
        if (payload == null) {
            runCatching { file.delete() }
            return
        }
        if (!isProductionProvider()) return
        if (postCrashPayload(payload)) {
            runCatching { file.delete() }
        }
    }

    internal fun resetForTests(newScope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)) {
        scope = newScope
        httpClient = null
        crashFile = null
        isProductionProvider = { isProductionBuild }
        consentProvider = { ConsentController.canRequestAds.value }
        apiBaseUrlProvider = { DatabaseConstants.API_GATEWAY_URL }
        crashlyticsRecorder = { throwable ->
            runCatching { FirebaseCrashlytics.getInstance().recordException(throwable) }
        }
    }

    internal fun handleUncaught(throwable: Throwable) {
        if (!consentProvider()) return
        val file = crashFile ?: return
        val payload = buildPayload(throwable, null)
        runCatching {
            file.writeText(json.encodeToString(AppCrashPayload.serializer(), payload))
        }
    }

    private fun buildPayload(throwable: Throwable, customMessage: String?): AppCrashPayload {
        val sw = StringWriter()
        throwable.printStackTrace(PrintWriter(sw))
        val cfg = AppBuildConfigHolder.current
        val msg = listOfNotNull(customMessage, throwable.message).joinToString(": ").ifEmpty { "Unknown error" }
        return AppCrashPayload(
            appVersion = cfg.versionName,
            versionCode = cfg.versionCode,
            errorType = throwable::class.java.simpleName.ifEmpty { "Exception" },
            errorMessage = msg.take(500),
            stackTrace = sw.toString().take(4000),
            deviceModel = "${Build.MANUFACTURER} ${Build.MODEL}",
            osVersion = "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})",
        )
    }

    private suspend fun postCrashPayload(payload: AppCrashPayload): Boolean {
        val url = "${apiBaseUrlProvider().trimEnd('/')}/v1/crashes"
        val client = httpClient
        if (client != null) {
            return try {
                val response = client.post(url) {
                    contentType(ContentType.Application.Json)
                    setBody(payload)
                }
                response.status.value in 200..299
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                false
            }
        }
        return withContext(Dispatchers.IO) {
            var connection: HttpURLConnection? = null
            try {
                val bodyBytes = json.encodeToString(AppCrashPayload.serializer(), payload).toByteArray(Charsets.UTF_8)
                connection = (URL(url).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 5_000
                    readTimeout = 5_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setFixedLengthStreamingMode(bodyBytes.size)
                }
                connection.outputStream.use { it.write(bodyBytes) }
                connection.responseCode in 200..299
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                false
            } finally {
                connection?.disconnect()
            }
        }
    }
}
