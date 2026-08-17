@echo off
echo Desplegando MediSwift Hospital a Firebase (mediswift-hospital)...
echo.
cd /d "%~dp0"

echo [1/2] Compilando produccion...
call npm run build
if errorlevel 1 (
  echo Error en la compilacion. Abortando.
  pause
  exit /b 1
)

echo.
echo [2/2] Desplegando hosting + reglas Firestore + Storage...
call npx firebase-tools deploy --only hosting,firestore:rules,storage --project mediswift-hospital
if errorlevel 1 (
  echo.
  echo Storage no disponible o error parcial. Reintentando sin Storage...
  call npx firebase-tools deploy --only hosting,firestore:rules --project mediswift-hospital
  if errorlevel 1 (
    echo.
    echo Si falla por autenticacion, ejecute: npx firebase-tools login
    pause
    exit /b 1
  )
  echo.
  echo NOTA: Active Firebase Storage en la consola para subir plantillas PDF:
  echo https://console.firebase.google.com/project/mediswift-hospital/storage
)

echo.
echo Despliegue completado.
echo URL: https://mediswift-hospital.web.app
pause