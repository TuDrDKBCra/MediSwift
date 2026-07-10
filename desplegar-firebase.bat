@echo off
echo Desplegando reglas de Firestore a mediswift-hospital...
echo.
echo Requisitos: npm install -g firebase-tools
echo Luego: firebase login
echo.
cd /d "%~dp0"
firebase deploy --only firestore:rules --project mediswift-hospital
pause