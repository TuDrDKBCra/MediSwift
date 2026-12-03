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

function Write-OfflineFallbackHtml([string]$targetDir, [string]$appTitle, [string]$liveUrl) {
    $offlineHtml = @"
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>$appTitle</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: #0f172a;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      max-width: 380px;
      width: 100%;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 16px;
      padding: 28px 24px;
      text-align: center;
    }
    .icon-wrap {
      width: 48px;
      height: 48px;
      margin: 0 auto 16px;
      border-radius: 12px;
      background: rgba(56, 189, 248, 0.12);
      color: #38bdf8;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    h1 { font-size: 18px; font-weight: 700; margin-bottom: 8px; }
    p { font-size: 14px; line-height: 1.5; color: #94a3b8; margin-bottom: 20px; }
    button {
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 12px 16px;
      border: none;
      border-radius: 10px;
      background: #0284c7;
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    button:active { background: #0369a1; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-wrap">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M5 12.55a11 11 0 0 1 14.08 0"></path>
        <path d="M1.42 9a16 16 0 0 1 21.16 0"></path>
        <path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path>
        <line x1="12" y1="20" x2="12.01" y2="20"></line>
      </svg>
    </div>
    <h1>Sin conexión de red</h1>
    <p>$appTitle se reconectará automáticamente en cuanto vuelva la señal Wi-Fi o datos móviles.</p>
    <button type="button" onclick="window.location.replace('$liveUrl')">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="23 4 23 10 17 10"></polyline>
        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
      </svg>
      <span>Reintentar ahora</span>
    </button>
  </div>
  <script>
    window.addEventListener('online', function () {
      window.location.replace('$liveUrl');
    });
  </script>
</body>
</html>
"@
    [System.IO.File]::WriteAllText((Join-Path $targetDir "offline.html"), $offlineHtml, $utf8NoBom)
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
# 1. COMPILAR ACHESWIFT APK OTA (com.mediswift.acheswift -> AcheSwift.apk)
# =====================================================================
Write-Host "`n=== [1/2] Preparando AcheSwift APK auto-actualizable via Firebase Hosting ==="

if (Test-Path $apkSrc) {
    Remove-Item -Force $apkSrc -ErrorAction SilentlyContinue
}
if (Test-Path $publicAssetsDir) {
    Remove-Item -Recurse -Force $publicAssetsDir -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Path $publicAssetsDir -Force | Out-Null

Write-OfflineFallbackHtml -targetDir $publicAssetsDir -appTitle "AcheSwift" -liveUrl "https://ache-swift.web.app"
Copy-Item -Path (Join-Path $acheSrcDir "favicon.png") -Destination (Join-Path $publicAssetsDir "favicon.png") -Force -ErrorAction SilentlyContinue

$capAche = @"
{
	"appId": "com.mediswift.acheswift",
	"appName": "AcheSwift",
	"webDir": "public",
	"server": {
		"url": "https://ache-swift.web.app",
		"cleartext": false,
		"errorPath": "offline.html",
		"allowNavigation": [
			"ache-swift.web.app",
			"ache-swift.firebaseapp.com",
			"mediswift-hospital.web.app",
			"mediswift-hospital.firebaseapp.com"
		]
	}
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

if (Test-Path $apkSrc) {
    Copy-Item $apkSrc $acheApkDesktop -Force
    $sizeAche = (Get-Item $acheApkDesktop).Length / 1MB
    Write-Host ("¡Éxito! AcheSwift.apk (OTA) generado en: " + $acheApkDesktop + " (" + [math]::Round($sizeAche, 2) + " MB)")
} else {
    throw "No se encontró AcheSwift.apk generado en $apkSrc"
}

# =====================================================================
# 2. COMPILAR MEDISWIFT APK OTA (com.mediswift.hospital -> MediSwift.apk)
# =====================================================================
Write-Host "`n=== [2/2] Preparando MediSwift APK auto-actualizable via Firebase Hosting ==="

if (Test-Path $apkSrc) {
    Remove-Item -Force $apkSrc -ErrorAction SilentlyContinue
}
if (Test-Path $publicAssetsDir) {
    Remove-Item -Recurse -Force $publicAssetsDir -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Path $publicAssetsDir -Force | Out-Null

Write-OfflineFallbackHtml -targetDir $publicAssetsDir -appTitle "MediSwift" -liveUrl "https://mediswift-hospital.web.app"
Copy-Item -Path (Join-Path $repoRoot "public\favicon.png") -Destination (Join-Path $publicAssetsDir "favicon.png") -Force -ErrorAction SilentlyContinue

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
	"webDir": "dist",
	"server": {
		"url": "https://mediswift-hospital.web.app",
		"cleartext": false,
		"errorPath": "offline.html",
		"allowNavigation": [
			"mediswift-hospital.web.app",
			"mediswift-hospital.firebaseapp.com",
			"ache-swift.web.app",
			"ache-swift.firebaseapp.com"
		]
	}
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
    Write-Host ("¡Éxito! MediSwift.apk (OTA) generado en: " + $mediApkDesktop + " (" + [math]::Round($sizeMedi, 2) + " MB)")
} else {
    throw "No se encontró MediSwift.apk generado en $apkSrc"
}
