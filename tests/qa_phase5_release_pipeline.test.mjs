import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

describe("Phase 5: Android Release Build Pipeline & Keystore Signing (QA-02)", () => {
  const gradlePath = path.join(ROOT_DIR, "android/app/build.gradle");
  const keyExamplePath = path.join(ROOT_DIR, "android/key.properties.example");
  const gitignorePath = path.join(ROOT_DIR, ".gitignore");
  const pkgJsonPath = path.join(ROOT_DIR, "package.json");
  const batScriptPath = path.join(ROOT_DIR, "scripts/generate-keystore.bat");
  const shScriptPath = path.join(ROOT_DIR, "scripts/generate-keystore.sh");

  test("Android app build.gradle exists with correct namespace and SDK version", () => {
    assert.ok(fs.existsSync(gradlePath), "android/app/build.gradle must exist");
    const gradleContent = fs.readFileSync(gradlePath, "utf8");
    assert.ok(gradleContent.includes('namespace "com.expedient43.app"'), "Must define matching namespace");
    assert.ok(
      gradleContent.includes("targetSdkVersion") && (gradleContent.includes("34") || gradleContent.includes("35")),
      "Must target modern Android SDK 34 or 35 for Google Play Store compliance"
    );
  });

  test("build.gradle configures release signingConfig via key.properties", () => {
    const gradleContent = fs.readFileSync(gradlePath, "utf8");
    assert.ok(gradleContent.includes("keyPropertiesFile"), "Must check for key.properties file");
    assert.ok(gradleContent.includes("signingConfigs"), "Must define signingConfigs block");
    assert.ok(gradleContent.includes("release {"), "Must configure release signing");
    assert.ok(gradleContent.includes("signingConfig signingConfigs.release"), "Must bind release signing to release build");
    assert.ok(gradleContent.includes("minifyEnabled true"), "Must enable Proguard code minification");
    assert.ok(gradleContent.includes("shrinkResources true"), "Must enable resource shrinking");
  });

  test("android/key.properties.example provides template for confidential credentials", () => {
    assert.ok(fs.existsSync(keyExamplePath), "key.properties.example must exist");
    const exampleContent = fs.readFileSync(keyExamplePath, "utf8");
    assert.ok(exampleContent.includes("storePassword"), "Must document storePassword");
    assert.ok(exampleContent.includes("keyPassword"), "Must document keyPassword");
    assert.ok(exampleContent.includes("keyAlias"), "Must document keyAlias");
    assert.ok(exampleContent.includes("storeFile"), "Must document storeFile");
  });

  test(".gitignore protects keystore binaries and key.properties from leaks", () => {
    const gitignore = fs.readFileSync(gitignorePath, "utf8");
    assert.ok(gitignore.includes("*.jks"), "Must ignore *.jks");
    assert.ok(gitignore.includes("*.keystore"), "Must ignore *.keystore");
    assert.ok(gitignore.includes("key.properties"), "Must ignore key.properties");
  });

  test("package.json includes Android release sync and build scripts", () => {
    const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
    assert.ok(pkg.scripts["cap:sync"], "Must have cap:sync script");
    assert.ok(pkg.scripts["build:android"], "Must have build:android script");
  });

  test("Keystore generation scripts exist for both Windows and Unix", () => {
    assert.ok(fs.existsSync(batScriptPath), "scripts/generate-keystore.bat must exist");
    assert.ok(fs.existsSync(shScriptPath), "scripts/generate-keystore.sh must exist");
    const batContent = fs.readFileSync(batScriptPath, "utf8");
    const shContent = fs.readFileSync(shScriptPath, "utf8");
    assert.ok(batContent.includes("keytool -genkey"), "Batch script must call keytool");
    assert.ok(shContent.includes("keytool -genkey"), "Bash script must call keytool");
  });

  test("ProGuard keeps NativeDownloadBridge JavascriptInterface & BootReceiver uses localized titles/TimeZone", () => {
    const proguardPath = path.join(ROOT_DIR, "android/app/proguard-rules.pro");
    const bootReceiverPath = path.join(ROOT_DIR, "android/app/src/main/java/com/expedient43/app/BootReceiver.java");
    const pushSendPath = path.join(ROOT_DIR, "src/app/api/push/send/route.ts");

    const proguard = fs.readFileSync(proguardPath, "utf8");
    const bootReceiver = fs.readFileSync(bootReceiverPath, "utf8");
    const pushSend = fs.readFileSync(pushSendPath, "utf8");

    assert.ok(proguard.includes("MainActivity$NativeDownloadBridge"), "Must explicitly keep NativeDownloadBridge under R8");
    assert.ok(proguard.includes("@android.webkit.JavascriptInterface"), "Must keep JavascriptInterface methods");
    assert.ok(bootReceiver.includes("TimeZone.getDefault()"), "BootReceiver must avoid hardcoded WIB fallback");
    assert.ok(bootReceiver.includes('prayer.optString("title"'), "BootReceiver must restore saved localized prayer titles");
    assert.ok(pushSend.includes('sub.endpoint.startsWith("fcm:")'), "/api/push/send must route fcm: tokens to sendFcmNotification");
  });

  test("Free GitHub Actions Android CI builds with JDK 21, verifies APK signature & generates SHA-256", () => {
    const androidCiPath = path.join(ROOT_DIR, ".github/workflows/build-android.yml");
    const iosCiPath = path.join(ROOT_DIR, ".github/workflows/build-ios.yml");

    assert.ok(fs.existsSync(androidCiPath), ".github/workflows/build-android.yml must exist");
    const androidCi = fs.readFileSync(androidCiPath, "utf8");
    const iosCi = fs.readFileSync(iosCiPath, "utf8");

    assert.ok(androidCi.includes("ubuntu-latest"), "Android CI must use free ubuntu-latest runner");
    assert.ok(androidCi.includes("java-version: '21'"), "Android CI must use JDK 21 matching capacitor.build.gradle");
    assert.ok(androidCi.includes("./gradlew assembleRelease"), "Must run Gradle release build");
    assert.ok(androidCi.includes("sha256sum"), "Must generate SHA-256 checksum artifact");
    assert.ok(androidCi.includes("apksigner"), "Must verify signed APK certificate");
    assert.ok(androidCi.includes("ANDROID_KEYSTORE_BASE64"), "Must support release signing via GitHub Secrets");
    assert.ok(!iosCi.includes("branches: [ main, master ]"), "iOS unsigned IPA workflow must stay manual-only");
  });
});
