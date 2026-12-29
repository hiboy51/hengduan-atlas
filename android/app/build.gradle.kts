import java.util.Base64

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val projectDirAtlas = rootProject.projectDir.parentFile
val resourcesRoot = layout.buildDirectory.dir("generated/atlasAssets")
val mobileStage = layout.buildDirectory.dir("generated/mobile/atlas")
val indexUrl = "https://github.com/hiboy51/hengduan-atlas/releases/download/android-updates/stable.json"
val verificationKey = rootProject.file("update-public.der.b64").readText().trim()
val testEndpoint = providers.gradleProperty("testIndexUrl").orNull
val testKey = providers.gradleProperty("testUpdateKey").orNull
val buildNumber = providers.gradleProperty("atlasCode").orElse("3").get().toInt()
val displayVersion = providers.gradleProperty("atlasName").orElse("0.1.0").get()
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
        buildConfigField("String", "PUBLIC_KEY", "\"$verificationKey\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            if (testEndpoint != null) buildConfigField("String", "INDEX_URL", "\"$testEndpoint\"")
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
            res.srcDir(projectDirAtlas.resolve("dist/update-fixture/res"))
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
tasks.named("preBuild").configure { dependsOn(stageAtlas) }

// No baseline profiles or externally callable benchmark receiver in this APK.
configurations.configureEach { exclude(group = "androidx.profileinstaller", module = "profileinstaller") }
dependencies {
    implementation("androidx.activity:activity:1.10.1")
    implementation("androidx.webkit:webkit:1.13.0")
}
