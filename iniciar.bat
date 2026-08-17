@echo off
cd /d "%~dp0"
echo Cerrando servidores anteriores en puertos 5173 y 5174...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173 :5174" ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
echo.
echo Iniciando MediSwift Hospital HIS...
"C:\Program Files\nodejs\npm.cmd" run dev
pause