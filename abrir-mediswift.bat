@echo off
title MediSwift HIS
set URL=https://mediswift-hospital.web.app

echo Abriendo MediSwift HIS en modo aplicacion (sin barra de direcciones)...

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%URL% --window-size=1280,800
  exit /b 0
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%URL% --window-size=1280,800
  exit /b 0
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL% --window-size=1280,800
  exit /b 0
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app=%URL% --window-size=1280,800
  exit /b 0
)

where msedge >nul 2>&1
if %ERRORLEVEL%==0 (
  start "" msedge --app=%URL% --window-size=1280,800
  exit /b 0
)
where chrome >nul 2>&1
if %ERRORLEVEL%==0 (
  start "" chrome --app=%URL% --window-size=1280,800
  exit /b 0
)

start "" %URL%
echo No se encontro Edge ni Chrome. Se abrio en el navegador predeterminado.
pause