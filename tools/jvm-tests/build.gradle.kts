plugins {
    // The Kotlin of React Native 0.83 to 0.86, the oldest this package supports.
    kotlin("jvm") version "2.1.20"
}

repositories {
    mavenCentral()
}

kotlin {
    jvmToolchain(21)
}

sourceSets {
    main {
        kotlin.srcDir("../../android/src/main/java/sh/pug/reactnative/bridge")
    }
}

dependencies {
    // Android ships org.json in the platform.
    implementation("org.json:json:20260814")
    testImplementation(kotlin("test"))
}

tasks.test {
    useJUnitPlatform()
}
