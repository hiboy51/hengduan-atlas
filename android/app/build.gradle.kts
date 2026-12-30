import java.util.Base64
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val projectDirAtlas = rootProject.projectDir.parentFile
val resourcesRoot = layout.buildDirectory.dir("generated/atlasAssets")
val mobileStage = layout.buildDirectory.dir("generated/mobile/atlas")
// Private site identifiers are provided by the local builder, never by a downloaded feed.
val localSettings = Properties().apply {
    rootProject.file("local.properties").takeIf { it.isFile }?.inputStream()?.use { load(it) }
}
val dropHost = providers.environmentVariable("ATLAS_DROP_HOST").orNull
    ?: localSettings.getProperty("atlasDropHost", "")
require(dropHost.isEmpty() || Regex("""[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.gicp\.fun""").matches(dropHost))
val indexUrl = if (dropHost.isEmpty()) "" else "https://$dropHost/android/stable.json"
val mirrorUrl = "https://github.com/hiboy51/hengduan-atlas/releases/download/android-updates-v2/stable.json"
val verificationKey = rootProject.file("update-public.der.b64").readText().trim()
val testEndpoint = providers.gradleProperty("testIndexUrl").orNull
val testKey = providers.gradleProperty("testUpdateKey").orNull
val testRoot = providers.gradleProperty("testFixtureRoot").orNull
    ?.let { projectDirAtlas.resolve(it) } ?: projectDirAtlas.resolve("dist/update-fixture")
val buildNumber = providers.gradleProperty("atlasCode").orElse("7").get().toInt()
val displayVersion = providers.gradleProperty("atlasName").orElse("0.1.3").get()
require(displayVersion.matches(Regex("""[0-9]+\.[0-9]+\.[0-9]+""")) && buildNumber > 0)
require(testEndpoint == null || testEndpoint.matches(Regex("""https://localhost:[0-9]+/stable\.json""")))
require((testEndpoint == null) == (testKey == null))
require(testKey == null || Base64.getDecoder().decode(testKey).isNotEmpty())

val buildAtlas by tasks.registering(Exec::class) {
    // Always regenerate. Licences and dated sources can expire without Git changes.
    workingDir(projectDirAtlas)
    val index = mobileStage.get().file("index.html").asFile
    commandLine("python3", "-B", "scripts/build_mobile.py", "--output", index.absolutePath)
}
val stageAtlas by tasks.registering(Sync::class) {
    dependsOn(buildAtlas)
    from(mobileStage)
    into(resourcesRoot.map { it.dir("atlas") })
}
android {
    namespace = "atlas.mobile"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.hengduan.atlas"
        minSdk = 29
        targetSdk = 36
        versionCode = buildNumber
        versionName = displayVersion
        buildConfigField("String", "INDEX_URL", "\"$indexUrl\"")
        buildConfigField("String", "MIRROR_URL", "\"$mirrorUrl\"")
        buildConfigField("String", "PUBLIC_KEY", "\"$verificationKey\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            if (testEndpoint != null) {
                val mirror = testEndpoint.removeSuffix("/stable.json") + "/mirror/stable.json"
                buildConfigField("String", "INDEX_URL", "\"$testEndpoint\"")
                buildConfigField("String", "MIRROR_URL", "\"$mirror\"")
            }
            if (testKey != null) buildConfigField("String", "PUBLIC_KEY", "\"$testKey\"")
        }
        release {
            // The verified unsigned artifact is signed outside Gradle.
            isDebuggable = false
        }
    }
    sourceSets["main"].assets.srcDir(resourcesRoot)
    if (testEndpoint != null) {
        sourceSets["debug"].apply {
            manifest.srcFile("src/updateTest/AndroidManifest.xml")
            res.srcDir("src/updateTest/res")
            res.srcDir(testRoot.resolve("res"))
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
tasks.named("preBuild").configure { dependsOn(stageAtlas) }
tasks.matching { it.name == "preReleaseBuild" }.configureEach {
    doFirst {
        require(indexUrl.isNotEmpty()) {
            "Set atlasDropHost in android/local.properties or ATLAS_DROP_HOST before building a release."
        }
    }
}

// No baseline profiles or externally callable benchmark receiver in this APK.
configurations.configureEach { exclude(group = "androidx.profileinstaller", module = "profileinstaller") }
dependencies {
    implementation("androidx.activity:activity:1.10.1")
    implementation("androidx.webkit:webkit:1.13.0")
}
