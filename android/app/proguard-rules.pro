# Expedient 43 Release ProGuard / R8 Keep Rules

# Preserve WebView JavascriptInterface methods called by Next.js WebView
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.expedient43.app.MainActivity$NativeDownloadBridge {
    public *;
}

# Preserve Firebase Messaging Service & BroadcastReceivers declared in AndroidManifest.xml
-keep class com.expedient43.app.ExpedientFirebaseService { *; }
-keep class com.expedient43.app.PrayerAlarmReceiver { *; }
-keep class com.expedient43.app.BootReceiver { *; }
-keep class com.expedient43.app.AdzanActionReceiver { *; }
-keep class com.expedient43.app.CallActionReceiver { *; }

# Keep source file and line numbers for readable Crash/Stacktrace diagnostics
-keepattributes SourceFile,LineNumberTable
