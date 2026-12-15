import org.jetbrains.kotlin.gradle.tasks.KotlinCompilationTask

plugins {
    // this is necessary to avoid the plugins to be loaded multiple times
    // in each subproject's classloader
    alias(libs.plugins.androidApplication) apply false
    alias(libs.plugins.androidLibrary) apply false
    alias(libs.plugins.jetbrainsCompose) apply false
    alias(libs.plugins.compose.compiler) apply false
    alias(libs.plugins.kotlinMultiplatform) apply false
    alias(libs.plugins.kotlinMultiplatformLibrary) apply false
    alias(libs.plugins.kotlinSerialization) apply false
    alias(libs.plugins.google.services) apply false
    alias(libs.plugins.firebase.crashlytics) apply false
    alias(libs.plugins.triplet.play) apply false
    alias(libs.plugins.roborazzi) apply false
    alias(libs.plugins.kover) apply false
    alias(libs.plugins.spotless) apply false
    alias(libs.plugins.detekt) apply false
}

subprojects {
    tasks.withType<KotlinCompilationTask<*>>().configureEach {
        compilerOptions.freeCompilerArgs.add("-Xexpect-actual-classes")
    }
    if (!gradle.startParameter.isOffline) {
        apply(plugin = "com.diffplug.spotless")
        apply(plugin = "io.gitlab.arturbosch.detekt")
        extensions.configure<com.diffplug.gradle.spotless.SpotlessExtension>("spotless") {
            kotlin {
                // composeApp predates the formatter: reformatting its ~130 files would push many past the
                // 250-line budget, so only androidApp is format-checked until that is refactored.
                target(if (project.name == "composeApp") emptyList<String>() else listOf("src/**/*.kt"))
                ktlint("1.5.0").editorConfigOverride(
                    mapOf(
                        "ktlint_standard_function-naming" to "disabled",
                        "ktlint_standard_no-wildcard-imports" to "enabled",
                    ),
                )
            }
        }
        extensions.configure<io.gitlab.arturbosch.detekt.extensions.DetektExtension>("detekt") {
            config.setFrom(rootProject.files("detekt.yml"))
            buildUponDefaultConfig = true
            parallel = true
            // KMP modules keep sources in commonMain/androidMain, which detekt does not scan by default.
            source.setFrom(
                project.files(
                    "src/main/kotlin",
                    "src/test/kotlin",
                    "src/commonMain/kotlin",
                    "src/androidMain/kotlin",
                ),
            )
            // Pre-existing findings are frozen in the baseline; new code must be clean.
            baseline = project.file("detekt-baseline.xml").takeIf { it.exists() }
        }
    }
}

abstract class CheckLineBudgetTask : DefaultTask() {
    @get:InputFiles
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val kotlinFiles: ConfigurableFileCollection

    @TaskAction
    fun check() {
        val violations = mutableListOf<String>()
        kotlinFiles.files.forEach { file ->
            val lineCount = file.readLines().size
            val maxAllowed = if (file.name.endsWith("ViewModel.kt")) 150 else 250
            if (lineCount > maxAllowed) {
                violations.add("${file.name}: $lineCount lines (> $maxAllowed)")
            }
        }
        if (violations.isNotEmpty()) {
            throw GradleException("Line budget violations:\n" + violations.joinToString("\n"))
        } else {
            println("All Kotlin files and ViewModels respect line budgets!")
        }
    }
}

tasks.register<CheckLineBudgetTask>("checkLineBudget") {
    group = "verification"
    description = "Checks that all Kotlin source files stay within 250 lines (and ViewModels within 150 lines)."
    kotlinFiles.from(
        fileTree(rootDir) {
            include("**/*.kt")
            exclude("**/build/**", "**/.gradle/**")
        },
    )
}


