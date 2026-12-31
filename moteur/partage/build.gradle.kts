// Le moteur de position, le même pour iPhone et Android. L'iPhone le reçoit en XCFramework (fabriqué sur un Mac), Android en compile directement les sources.
import org.jetbrains.kotlin.gradle.plugin.mpp.apple.XCFramework

plugins { kotlin("multiplatform") version "2.5.0" }

kotlin {
    jvm()
    if (System.getProperty("os.name").startsWith("Mac")) {
        val xcf = XCFramework("MoteurPartage")
        listOf(iosArm64(), iosSimulatorArm64()).forEach {
            it.binaries.framework { baseName = "MoteurPartage"; isStatic = true; binaryOption("bundleId", "io.github.nicosup.altisente.moteur"); xcf.add(this) }
        }
    }
    sourceSets { jvmTest.dependencies { implementation(kotlin("test")) } }
}
tasks.withType<Test> { testLogging { showStandardStreams = true; exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL } }
