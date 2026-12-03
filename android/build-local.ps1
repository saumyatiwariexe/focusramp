param(
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$Jdk = $env:JAVA_HOME,
    [string]$AiEndpoint = $env:FOCUSRAMP_AI_ENDPOINT,
    [switch]$AiLoopbackTest
)
$ErrorActionPreference = 'Stop'
if (-not $Sdk -or -not $Jdk) { throw 'Set ANDROID_HOME and JAVA_HOME, or pass -Sdk and -Jdk.' }
$project = $PSScriptRoot
$output = Join-Path $project 'app/build/sdk-local'
$cloudUrl = [string]$env:SUPABASE_URL
$cloudKey = [string]$env:SUPABASE_PUBLISHABLE_KEY
if (-not $AiEndpoint) { $AiEndpoint = 'https://focusramp.vercel.app/api/android-intensity' }
if ($AiLoopbackTest) {
    if ($AiEndpoint -cnotmatch '^http://127\.0\.0\.1:[1-9][0-9]{1,4}/api/android-intensity$') {
        throw 'AiLoopbackTest requires a 127.0.0.1 HTTP endpoint for the local mock only.'
    }
} elseif ($AiEndpoint -cne 'https://focusramp.vercel.app/api/android-intensity') {
    throw 'Release builds require the FocusRamp production HTTPS AI endpoint.'
}
if (($cloudUrl -ne '' -or $cloudKey -ne '') -and
    ($cloudUrl -cnotmatch '^https://[a-z0-9-]+\.supabase\.co$' -or $cloudKey -cnotmatch '^sb_publishable_[A-Za-z0-9_-]{10,}$')) {
    throw 'Set both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to valid public Supabase project values, or leave both blank.'
}
$buildTools = Join-Path $Sdk 'build-tools/36.0.0'
$androidJar = Join-Path $Sdk 'platforms/android-36/android.jar'
function Invoke-Checked([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed with exit code $LASTEXITCODE" }
}
New-Item -ItemType Directory -Force "$output/classes", "$output/dex", "$output/generated" | Out-Null
$configDir = Join-Path $output 'generated/app/focusramp'
New-Item -ItemType Directory -Force $configDir | Out-Null
$testMode = $AiLoopbackTest.IsPresent.ToString().ToLowerInvariant()
$buildConfig = "package app.focusramp;`npublic final class BuildConfig {`n  public static final String SUPABASE_URL = `"$cloudUrl`";`n  public static final String SUPABASE_PUBLISHABLE_KEY = `"$cloudKey`";`n  public static final String AI_ENDPOINT = `"$AiEndpoint`";`n  public static final boolean AI_TEST_LOOPBACK = $testMode;`n}`n"
[System.IO.File]::WriteAllText((Join-Path $configDir 'BuildConfig.java'), $buildConfig, [System.Text.UTF8Encoding]::new($false))
Invoke-Checked "$buildTools/aapt2.exe" @('compile', '--dir', "$project/app/src/main/res", '-o', "$output/resources.zip")
[xml]$manifest = Get-Content "$project/app/src/main/AndroidManifest.xml"
$manifest.manifest.SetAttribute('package', 'app.focusramp')
$manifest.manifest.SetAttribute('versionCode', 'http://schemas.android.com/apk/res/android', '8') | Out-Null
$manifest.manifest.SetAttribute('versionName', 'http://schemas.android.com/apk/res/android', '0.6.1') | Out-Null
if ($AiLoopbackTest) { $manifest.manifest.application.SetAttribute('usesCleartextTraffic', 'http://schemas.android.com/apk/res/android', 'true') | Out-Null }
$sdkNode = $manifest.CreateElement('uses-sdk')
$sdkNode.SetAttribute('minSdkVersion', 'http://schemas.android.com/apk/res/android', '26') | Out-Null
$sdkNode.SetAttribute('targetSdkVersion', 'http://schemas.android.com/apk/res/android', '36') | Out-Null
$manifest.manifest.AppendChild($sdkNode) | Out-Null
$manifest.Save("$output/AndroidManifest.xml")
Invoke-Checked "$buildTools/aapt2.exe" @('link', '-o', "$output/unsigned.apk", '-I', $androidJar, '--manifest', "$output/AndroidManifest.xml", '--java', "$output/generated", "$output/resources.zip")
$sources = @(Get-ChildItem "$project/app/src/main/java", "$output/generated" -Filter '*.java' -Recurse | ForEach-Object FullName)
Invoke-Checked "$Jdk/bin/javac.exe" (@('--release', '17', '-encoding', 'UTF-8', '-classpath', $androidJar, '-d', "$output/classes") + $sources)
Invoke-Checked "$Jdk/bin/jar.exe" @('cf', "$output/classes.jar", '-C', "$output/classes", '.')
Invoke-Checked "$Jdk/bin/java.exe" @('-cp', "$buildTools/lib/d8.jar", 'com.android.tools.r8.D8', '--min-api', '26', '--lib', $androidJar, '--output', "$output/dex", "$output/classes.jar")
Invoke-Checked "$Jdk/bin/jar.exe" @('uf', "$output/unsigned.apk", '-C', "$output/dex", 'classes.dex')
Invoke-Checked "$buildTools/zipalign.exe" @('-f', '4', "$output/unsigned.apk", "$output/aligned.apk")
# Development signing only. This disposable key lives in ignored build output.
if (-not (Test-Path "$output/debug.keystore")) {
    Invoke-Checked "$Jdk/bin/keytool.exe" @('-genkeypair', '-keystore', "$output/debug.keystore", '-storepass', 'android', '-keypass', 'android', '-alias', 'androiddebugkey', '-dname', 'CN=FocusRamp Development', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '3650')
}
$apkName = if ($AiLoopbackTest) { 'focusramp-ai-test.apk' } else { 'focusramp-experimental.apk' }
Invoke-Checked "$Jdk/bin/java.exe" @('-jar', "$buildTools/lib/apksigner.jar", 'sign', '--ks', "$output/debug.keystore", '--ks-pass', 'pass:android', '--key-pass', 'pass:android', '--out', "$output/$apkName", "$output/aligned.apk")
Invoke-Checked "$Jdk/bin/java.exe" @('-jar', "$buildTools/lib/apksigner.jar", 'verify', "$output/$apkName")
Write-Output "Built and signature-verified: $output/$apkName"
