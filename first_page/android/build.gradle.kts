group = "org.feeef.first_page"
version = "1.0"

plugins {
    id("com.android.library")
}

android {
    namespace = "org.feeef.first_page"
    compileSdk = 36

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        minSdk = 24
    }
}

dependencies {
    implementation("com.android.installreferrer:installreferrer:2.2")
}
