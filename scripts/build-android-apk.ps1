$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot'
$env:ANDROID_HOME = 'C:\Users\Jose\AppData\Local\Android\Sdk'
$env:PATH = "$env:JAVA_HOME\bin;" + $env:PATH

Write-Host "JAVA_HOME: $env:JAVA_HOME"
Write-Host "ANDROID_HOME: $env:ANDROID_HOME"

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$repoRoot = Resolve-Path "$PSScriptRoot\.."
$androidDir = Join-Path $repoRoot "android"
$acheSrcDir = "c:\Users\Jose\OneDrive\Desktop\ache-swift"
$publicAssetsDir = Join-Path $androidDir "app\src\main\assets\public"
$capConfigJson = Join-Path $androidDir "app\src\main\assets\capacitor.config.json"
$stringsXml = Join-Path $androidDir "app\src\main\res\values\strings.xml"
$buildGradle = Join-Path $androidDir "app\build.gradle"
$capBuildGradle = Join-Path $androidDir "app\capacitor.build.gradle"
$cordovaBuildGradle = Join-Path $androidDir "capacitor-cordova-android-plugins\build.gradle"
$nodeCapBuildGradle = Join-Path $repoRoot "node_modules\@capacitor\android\capacitor\build.gradle"
$apkSrc = Join-Path $androidDir "app\build\outputs\apk\debug\app-debug.apk"

function Ensure-Java17Compatibility {
    foreach ($gFile in @($capBuildGradle, $cordovaBuildGradle, $nodeCapBuildGradle)) {
        if (Test-Path $gFile) {
            $gContent = [System.IO.File]::ReadAllText($gFile).TrimStart([char]0xFEFF)
            $gContent = $gContent -replace 'VERSION_21', 'VERSION_17'
            [System.IO.File]::WriteAllText($gFile, $gContent, $utf8NoBom)
        }
    }
}

Set-Location -Path $androidDir
Ensure-Java17Compatibility

$capPluginBuild = Join-Path $repoRoot "node_modules\@capacitor\android\capacitor\build"
$cordovaPluginBuild = Join-Path $androidDir "capacitor-cordova-android-plugins\build"
if (Test-Path $capPluginBuild) {
    Remove-Item -Recurse -Force $capPluginBuild -ErrorAction SilentlyContinue
}
if (Test-Path $cordovaPluginBuild) {
    Remove-Item -Recurse -Force $cordovaPluginBuild -ErrorAction SilentlyContinue
}

$rawGradle = [System.IO.File]::ReadAllText($buildGradle).TrimStart([char]0xFEFF)

# =====================================================================
# 1. COMPILAR ACHESWIFT APK (com.mediswift.acheswift -> AcheSwift.apk)
# =====================================================================
Write-Host "`n=== [1/2] Preparando paquete web de AcheSwift para Android ==="

if (Test-Path $apkSrc) {
    Remove-Item -Force $apkSrc -ErrorAction SilentlyContinue
}
if (Test-Path $publicAssetsDir) {
    Remove-Item -Recurse -Force $publicAssetsDir -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Path $publicAssetsDir -Force | Out-Null

$acheItems = @(
    "index.html",
    "ache-custom-dialogs.js",
    "swifts-clinical-core.js",
    "his-system.js",
    "resumen-engine.js",
    "consulta-flow.js",
    "session-profile.js",
    "hc-ped-rn.js",
    "medicos-catalog.js",
    "expediente-hub.js",
    "instituciones-manager.js",
    "farmacia-rx-engine.js",
    "ipas-engine.js",
    "clinical-print-suite.js",
    "boot-idle.js",
    "mobile-portrait.css",
    "ache_style.css",
    "cie10-catalog-es.json",
    "manifest.webmanifest",
    "sw.js",
    "favicon.png",
    "logo-mediswift.png",
    "mediswift-logo.png",
    "mediswift-logo-white.png",
    "mediswift-logo-dark.png",
    "mediswift-logo.svg",
    "assets",
    "icons",
    "data"
)

foreach ($item in $acheItems) {
    $srcPath = Join-Path $acheSrcDir $item
    if (Test-Path $srcPath) {
        Copy-Item -Path $srcPath -Destination (Join-Path $publicAssetsDir $item) -Recurse -Force
    }
}

$capAche = @"
{
	"appId": "com.mediswift.acheswift",
	"appName": "AcheSwift",
	"webDir": "public"
}
"@
[System.IO.File]::WriteAllText($capConfigJson, $capAche, $utf8NoBom)

$stringsAche = @"
<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">AcheSwift</string>
    <string name="title_activity_main">AcheSwift</string>
    <string name="package_name">com.mediswift.acheswift</string>
    <string name="custom_url_scheme">com.mediswift.acheswift</string>
</resources>
"@
[System.IO.File]::WriteAllText($stringsXml, $stringsAche, $utf8NoBom)

$gradleAche = $rawGradle -replace 'applicationId\s+"com\.mediswift\.[^"]+"', 'applicationId "com.mediswift.acheswift"'
[System.IO.File]::WriteAllText($buildGradle, $gradleAche, $utf8NoBom)

if (Test-Path (Join-Path $androidDir "app\build")) {
    Remove-Item -Recurse -Force (Join-Path $androidDir "app\build") -ErrorAction SilentlyContinue
}

Write-Host "Compilando AcheSwift.apk (:app:assembleDebug)..."
.\gradlew.bat :app:assembleDebug --no-daemon
if ($LASTEXITCODE -ne 0) {
    throw "Fallo al compilar AcheSwift.apk con Gradle"
}

$acheApkDesktop = "C:\Users\Jose\Desktop\AcheSwift.apk"
$acheApkRepo = Join-Path $acheSrcDir "AcheSwift.apk"

if (Test-Path $apkSrc) {
    Copy-Item $apkSrc $acheApkDesktop -Force
    Copy-Item $apkSrc $acheApkRepo -Force
    $sizeAche = (Get-Item $acheApkDesktop).Length / 1MB
    Write-Host ("¡Éxito! AcheSwift.apk generado en: " + $acheApkDesktop + " (" + [math]::Round($sizeAche, 2) + " MB)")
} else {
    throw "No se encontró AcheSwift.apk generado en $apkSrc"
}

# =====================================================================
# 2. COMPILAR MEDISWIFT APK (com.mediswift.hospital -> MediSwift.apk)
# =====================================================================
Write-Host "`n=== [2/2] Restaurando y compilando MediSwift.apk ==="

if (Test-Path $apkSrc) {
    Remove-Item -Force $apkSrc -ErrorAction SilentlyContinue
}

Set-Location -Path $repoRoot
npx cap copy android
Set-Location -Path $androidDir
Ensure-Java17Compatibility

$capPluginBuild = Join-Path $repoRoot "node_modules\@capacitor\android\capacitor\build"
$cordovaPluginBuild = Join-Path $androidDir "capacitor-cordova-android-plugins\build"
if (Test-Path $capPluginBuild) {
    Remove-Item -Recurse -Force $capPluginBuild -ErrorAction SilentlyContinue
}
if (Test-Path $cordovaPluginBuild) {
    Remove-Item -Recurse -Force $cordovaPluginBuild -ErrorAction SilentlyContinue
}

$capMedi = @"
{
	"appId": "com.mediswift.hospital",
	"appName": "MediSwift",
	"webDir": "dist"
}
"@
[System.IO.File]::WriteAllText($capConfigJson, $capMedi, $utf8NoBom)

$stringsMedi = @"
<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">MediSwift</string>
    <string name="title_activity_main">MediSwift</string>
    <string name="package_name">com.mediswift.hospital</string>
    <string name="custom_url_scheme">com.mediswift.hospital</string>
</resources>
"@
[System.IO.File]::WriteAllText($stringsXml, $stringsMedi, $utf8NoBom)

$gradleMedi = $rawGradle -replace 'applicationId\s+"com\.mediswift\.[^"]+"', 'applicationId "com.mediswift.hospital"'
[System.IO.File]::WriteAllText($buildGradle, $gradleMedi, $utf8NoBom)

if (Test-Path (Join-Path $androidDir "app\build")) {
    Remove-Item -Recurse -Force (Join-Path $androidDir "app\build") -ErrorAction SilentlyContinue
}

Write-Host "Compilando MediSwift.apk (:app:assembleDebug)..."
.\gradlew.bat :app:assembleDebug --no-daemon
if ($LASTEXITCODE -ne 0) {
    throw "Fallo al compilar MediSwift.apk con Gradle"
}

$mediApkDesktop = "C:\Users\Jose\Desktop\MediSwift.apk"
if (Test-Path $apkSrc) {
    Copy-Item $apkSrc $mediApkDesktop -Force
    $sizeMedi = (Get-Item $mediApkDesktop).Length / 1MB
    Write-Host ("¡Éxito! MediSwift.apk generado en: " + $mediApkDesktop + " (" + [math]::Round($sizeMedi, 2) + " MB)")
} else {
    throw "No se encontró MediSwift.apk generado en $apkSrc"
}
