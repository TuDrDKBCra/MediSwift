# Orthanc acepta varios JSON a la vez: el segundo pisa las claves del primero.
# Este script agrega orthanc.fragment.json al comando del servicio, sin tocar
# el orthanc.json original (ese archivo trae comentarios y no es JSON estricto).

$ErrorActionPreference = "Stop"
$fragment = (Resolve-Path (Join-Path $PSScriptRoot "orthanc.fragment.json")).Path
$local = Join-Path $PSScriptRoot "orthanc.local.json"
if (-not (Test-Path $local)) {
  Write-Output "Falta orthanc.local.json con la clave del usuario mediswift."
  exit 1
}
$local = (Resolve-Path $local).Path
$service = Get-Service -Name "Orthanc" -ErrorAction SilentlyContinue

if (-not $service) {
  Write-Output "El servicio Orthanc no está instalado en esta PC."
  Write-Output "Cuando lo instales, vuelve a ejecutar este script."
  Write-Output "Fragmento listo: $fragment"
  exit 1
}

$reg = Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Services\Orthanc"
$image = $reg.ImagePath
if ($image -like "*orthanc.fragment.json*" -and $image -like "*orthanc.local.json*") {
  Write-Output "El servicio ya carga el fragmento y la clave local."
  exit 0
}

$nuevo = "$image `"$fragment`" `"$local`""
# sc.exe exige un espacio después del signo igual.
& sc.exe config Orthanc binPath= $nuevo
if ($LASTEXITCODE -ne 0) {
  Write-Output "No pude cambiar el servicio. Ejecuta PowerShell como administrador."
  exit $LASTEXITCODE
}

Restart-Service Orthanc
Write-Output "Orthanc reiniciado con $fragment"
