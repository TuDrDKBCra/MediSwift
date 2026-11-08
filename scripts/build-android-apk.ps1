$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = 'C:\Users\Jose\AppData\Local\Android\Sdk'
$env:PATH = "$env:JAVA_HOME\bin;" + $env:PATH

Write-Host "JAVA_HOME: $env:JAVA_HOME"
Write-Host "ANDROID_HOME: $env:ANDROID_HOME"

Set-Location -Path "$PSScriptRoot\..\android"

Write-Host "Deteniendo daemons de Gradle..."
.\gradlew.bat --stop

Start-Sleep -Seconds 2

Write-Host "Limpiando directorios de build..."
Get-ChildItem -Path . -Filter "build" -Recurse -Directory -ErrorAction SilentlyContinue | ForEach-Object {
    Remove-Item -Recurse -Force $_.FullName -ErrorAction SilentlyContinue
}

Write-Host "Compilando APK :app:assembleDebug..."
.\gradlew.bat :app:assembleDebug --no-daemon

$apkSrc = "app\build\outputs\apk\debug\app-debug.apk"
$apkDest = "C:\Users\Jose\Desktop\MediSwift.apk"

if (Test-Path $apkSrc) {
    Copy-Item $apkSrc $apkDest -Force
    $size = (Get-Item $apkDest).Length / 1MB
    Write-Host ("¡Éxito! APK generado en: " + $apkDest + " (" + [math]::Round($size, 2) + " MB)")
} else {
    Write-Error "No se encontró el APK generado en $apkSrc"
}
