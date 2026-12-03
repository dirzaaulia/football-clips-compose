import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.util.Properties

plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.compose.compiler)
    alias(libs.plugins.google.services)
    alias(libs.plugins.firebase.crashlytics)
    alias(libs.plugins.triplet.play)
    alias(libs.plugins.kover)
}

val localProperties = Properties().apply {
    val localPropertiesFile = rootProject.file("local.properties")
    if (localPropertiesFile.exists()) {
        localPropertiesFile.inputStream().use { stream ->
            load(stream)
        }
    }
}

fun getSecret(key: String, defaultValue: String = ""): String {
    return localProperties.getProperty(key)
        ?: providers.gradleProperty(key).orNull
        ?: providers.environmentVariable(key).orNull
        ?: defaultValue
}

val versionPropsFile = rootProject.file("version.properties")
val versionProps = Properties().apply {
    if (!versionPropsFile.exists()) {
        versionPropsFile.writeText("VERSION_MAJOR=3\nVERSION_MINOR=0\nVERSION_PATCH=0\nVERSION_BUILD=1\n")
    }
    versionPropsFile.inputStream().use { load(it) }
}

val major = versionProps.getProperty("VERSION_MAJOR", "3").toInt()
val minor = versionProps.getProperty("VERSION_MINOR", "0").toInt()
val patch = versionProps.getProperty("VERSION_PATCH", "0").toInt()
val buildNumber = (System.getenv("BUILD_NUMBER")?.toIntOrNull()
    ?: providers.gradleProperty("buildNumber").orNull?.toIntOrNull()
    ?: versionProps.getProperty("VERSION_BUILD", "89832570").toInt())
val targetTrack = providers.gradleProperty("track").orNull
    ?: System.getenv("TRACK")
    ?: "internal"

val targetPriority = providers.gradleProperty("updatePriority").orNull?.toIntOrNull()
    ?: System.getenv("UPDATE_PRIORITY")?.toIntOrNull()
    ?: 0

val rawUserFraction = (providers.gradleProperty("userFraction").orNull
    ?: System.getenv("USER_FRACTION"))?.toDoubleOrNull()

val requestedReleaseStatus = (providers.gradleProperty("releaseStatus").orNull
    ?: System.getenv("RELEASE_STATUS"))?.uppercase()

val resolvedReleaseStatus = when (requestedReleaseStatus) {
    "IN_PROGRESS" -> com.github.triplet.gradle.androidpublisher.ReleaseStatus.IN_PROGRESS
    "DRAFT" -> com.github.triplet.gradle.androidpublisher.ReleaseStatus.DRAFT
    "HALTED" -> com.github.triplet.gradle.androidpublisher.ReleaseStatus.HALTED
    "COMPLETED" -> com.github.triplet.gradle.androidpublisher.ReleaseStatus.COMPLETED
    else -> if (rawUserFraction != null && rawUserFraction < 1.0) {
        com.github.triplet.gradle.androidpublisher.ReleaseStatus.IN_PROGRESS
    } else {
        com.github.triplet.gradle.androidpublisher.ReleaseStatus.COMPLETED
    }
}

play {
    val playKeyPath = localProperties.getProperty("PLAY_SERVICE_ACCOUNT")
        ?: System.getenv("PLAY_SERVICE_ACCOUNT")
        ?: "play-console-key.json"
    val playKeyFile = rootProject.file(playKeyPath)
    if (playKeyFile.exists()) {
        serviceAccountCredentials.set(playKeyFile)
    }
    defaultToAppBundles.set(true)
    track.set(targetTrack)
    updatePriority.set(targetPriority)
    releaseStatus.set(resolvedReleaseStatus)
    if (resolvedReleaseStatus == com.github.triplet.gradle.androidpublisher.ReleaseStatus.IN_PROGRESS) {
        userFraction.set(rawUserFraction ?: 0.1)
    }
}

val keystorePath = localProperties.getProperty("KEYSTORE_FILE")
    ?: providers.gradleProperty("KEYSTORE_FILE").orNull
    ?: System.getenv("KEYSTORE_FILE")
    ?: ""
val resolvedKeystoreFile = if (keystorePath.isNotBlank()) file(keystorePath) else null
val releaseStorePass = localProperties.getProperty("KEYSTORE_PASSWORD")
    ?: providers.gradleProperty("KEYSTORE_PASSWORD").orNull
    ?: System.getenv("KEYSTORE_PASSWORD")
    ?: ""
val releaseAlias = localProperties.getProperty("KEY_ALIAS")
    ?: providers.gradleProperty("KEY_ALIAS").orNull
    ?: System.getenv("KEY_ALIAS")
    ?: ""
val releaseKeyPass = localProperties.getProperty("KEY_PASSWORD")
    ?: providers.gradleProperty("KEY_PASSWORD").orNull
    ?: System.getenv("KEY_PASSWORD")
    ?: ""
val hasReleaseKeystore =
    resolvedKeystoreFile?.exists() == true &&
        releaseStorePass.isNotEmpty() &&
        releaseAlias.isNotEmpty() &&
        releaseKeyPass.isNotEmpty()

android {
    namespace = "com.dirzaaulia.footballclips"
    compileSdk = libs.versions.android.compileSdk.get().toInt()

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        applicationId = "com.dirzaaulia.footballclips"
        minSdk = libs.versions.android.minSdk.get().toInt()
        targetSdk = libs.versions.android.targetSdk.get().toInt()

        versionCode = buildNumber
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        versionName = when (targetTrack.lowercase()) {
            "production", "prod" -> "$major.$minor.$patch ($buildNumber)"
            "beta" -> "$major.$minor.$patch-beta.$buildNumber"
            "alpha" -> "$major.$minor.$patch-alpha.$buildNumber"
            else -> "$major.$minor.$patch-internal.$buildNumber"
        }

        manifestPlaceholders["admobAppId"] = getSecret("ADMOB_APP_ID")

        buildConfigField("String", "REVENUECAT_API_KEY", "\"${getSecret("REVENUECAT_API_KEY")}\"")
        buildConfigField("String", "DATABASE_URL", "\"${getSecret("DATABASE_URL", "https://edge.fc.dirzaaulia.com")}\"")
        buildConfigField("String", "API_GATEWAY_URL", "\"${getSecret("API_GATEWAY_URL", "https://api.fc.dirzaaulia.com")}\"")
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"${getSecret("GOOGLE_WEB_CLIENT_ID")}\"")
        buildConfigField("String", "ADMOB_APP_ID", "\"${getSecret("ADMOB_APP_ID")}\"")
        buildConfigField("String", "ADMOB_BANNER_ID", "\"${getSecret("ADMOB_BANNER_ID")}\"")
        buildConfigField("String", "ADMOB_NATIVE_ID", "\"${getSecret("ADMOB_NATIVE_ID")}\"")
        buildConfigField("String", "ADMOB_INTERSTITIAL_ID", "\"${getSecret("ADMOB_INTERSTITIAL_ID")}\"")
        buildConfigField("String", "ADMOB_APP_OPEN_ID", "\"${getSecret("ADMOB_APP_OPEN_ID")}\"")
        buildConfigField("String", "RELEASE_TRACK", "\"${targetTrack.lowercase()}\"")
        buildConfigField("String", "VERSION_NAME", "\"$versionName\"")
        androidResources {
            localeFilters += setOf("en", "id", "es", "pt")
        }
    }

    packaging {
        resources {
            excludes += setOf(
                "META-INF/{AL2.0,LGPL2.1}",
                "META-INF/DEPENDENCIES",
                "META-INF/LICENSE*",
                "META-INF/NOTICE*",
                "META-INF/*.kotlin_module",
                "META-INF/**/*.kotlin_module",
                "META-INF/*:*",
                "META-INF/**/*:*",
                "**/attach_hotspot_windows.dll",
            )
        }
    }

    signingConfigs {
        if (hasReleaseKeystore) {
            create("release") {
                storeFile = resolvedKeystoreFile
                storePassword = releaseStorePass
                keyAlias = releaseAlias
                keyPassword = releaseKeyPass
            }
        }
    }

    buildTypes {
        getByName("debug") {
            signingConfig = signingConfigs.getByName("debug")
        }
        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "src/main/keepRules/rules.keep",
            )
            if (hasReleaseKeystore) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_11)
    }
}

dependencies {
    implementation(project(":composeApp"))
    implementation(libs.androidx.profileinstaller)
    implementation(libs.androidx.collection)
    implementation(libs.androidx.collection.ktx)

    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.core.splashscreen)
    implementation(libs.androidx.work.runtime)
    implementation(libs.androidx.glance.appwidget)
    implementation(libs.androidx.glance.material3)
    implementation(libs.admob.nextgen)
    implementation(libs.google.ump)
    implementation(libs.coil.core)
    implementation(libs.coil.svg)
    implementation(libs.koin.core)
    implementation(libs.koin.android)
    implementation(libs.revenuecat.sdk)
    implementation(project.dependencies.platform(libs.firebase.bom))
    implementation(libs.firebase.crashlytics)
    implementation(libs.firebase.analytics)
    implementation(libs.firebase.messaging)
    implementation(libs.play.app.update)
    implementation(libs.kotlinx.serialization.json)

    debugImplementation(libs.chucker.library)
    debugImplementation(libs.compose.ui.tooling)
    debugImplementation(libs.compose.ui.test.manifest)
    implementation(libs.compose.ui.tooling.preview)
    releaseImplementation(libs.chucker.library.no.op)

    testImplementation(libs.junit)
    androidTestImplementation(libs.androidx.test.junit)
    androidTestImplementation(libs.androidx.test.runner)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.uiautomator)
    androidTestImplementation(libs.compose.ui.test.junit4)
    androidTestImplementation(libs.kotlinx.coroutines.test)
}

abstract class RequireReleaseKeystoreAction @javax.inject.Inject constructor() : Action<Task> {
    @get:Input
    abstract val configured: Property<Boolean>

    override fun execute(task: Task) {
        if (!configured.get()) {
            throw GradleException(
                "Missing release keystore configuration. Provide KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS, and KEY_PASSWORD.",
            )
        }
    }
}

abstract class RequireReleaseSecretsAction @javax.inject.Inject constructor() : Action<Task> {
    @get:Input
    abstract val missingSecrets: ListProperty<String>

    @get:Input
    abstract val googleServicesError: Property<String>

    override fun execute(task: Task) {
        val missing = missingSecrets.get()
        if (missing.isNotEmpty()) {
            throw GradleException("Missing required release secrets: ${missing.joinToString(", ")}")
        }
        val gsError = googleServicesError.get()
        if (gsError.isNotEmpty()) {
            throw GradleException(gsError)
        }
    }
}

val requiredReleaseSecretKeys = listOf(
    "REVENUECAT_API_KEY",
    "GOOGLE_WEB_CLIENT_ID",
    "ADMOB_APP_ID",
    "ADMOB_BANNER_ID",
    "ADMOB_NATIVE_ID",
    "ADMOB_INTERSTITIAL_ID",
    "ADMOB_APP_OPEN_ID",
)
val missingReleaseSecrets = requiredReleaseSecretKeys.filter { getSecret(it).isBlank() }
val googleServicesFile = file("google-services.json")
val releaseGoogleServicesError = when {
    !googleServicesFile.exists() ->
        "Missing androidApp/google-services.json. Fetch the real config from Firebase project 'highlightdata'."
    else -> {
        val text = googleServicesFile.readText()
        val mockMarkers = listOf("footballclips-mock", "1234567890", "AIzaSyMock")
        val hit = mockMarkers.firstOrNull { text.contains(it, ignoreCase = true) }
        if (hit != null) {
            "androidApp/google-services.json contains mock marker '$hit'. Replace with real 'highlightdata' config."
        } else {
            ""
        }
    }
}
val releaseKeystoreReady = hasReleaseKeystore
tasks.configureEach {
    val isReleasePackagingTask = name == "packageRelease" ||
        name == "assembleRelease" ||
        name.startsWith("bundleRelease") ||
        name.startsWith("publishRelease") ||
        name.startsWith("signRelease")
    if (isReleasePackagingTask) {
        val guard = objects.newInstance(RequireReleaseKeystoreAction::class.java)
        guard.configured.set(releaseKeystoreReady)
        doFirst(guard)
        val secretGuard = objects.newInstance(RequireReleaseSecretsAction::class.java)
        secretGuard.missingSecrets.set(missingReleaseSecrets)
        secretGuard.googleServicesError.set(releaseGoogleServicesError)
        doFirst(secretGuard)
    }
}
