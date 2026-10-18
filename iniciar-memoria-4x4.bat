@echo off
chcp 65001 >nul
echo ============================================================================
echo   MEMORIA UNIFICADA 4x4 (Antigravity + Grok Build + Gemini Web + Grok Web)
echo ============================================================================

REM 1. Asegurar que ai-memory serve este corriendo en 127.0.0.1:9077
netstat -ano | findstr ":9077" >nul
if %errorlevel% neq 0 (
    echo [1/3] Iniciando daemon ai-memory en 127.0.0.1:9077...
    start "" /B "C:\Users\Jose\.local\bin\ai-memory.exe" serve --host 127.0.0.1 --port 9077 --db "C:\Users\Jose\ai-memory.db" --agent-id "host:DESKTOP-PVMIO02"
    timeout /t 2 >nul
) else (
    echo [1/3] Daemon ai-memory ya activo en 127.0.0.1:9077.
)

REM 2. Iniciar puente 4x4 en 127.0.0.1:9088
netstat -ano | findstr ":9088" >nul
if %errorlevel% neq 0 (
    echo [2/3] Iniciando puente MCP + Web en 127.0.0.1:9088...
    start "" /B "C:\Program Files\nodejs\node.exe" "%~dp0tools\ai-memory-bridge.mjs"
    timeout /t 2 >nul
) else (
    echo [2/3] Puente MCP + Web ya activo en 127.0.0.1:9088.
)

REM 3. Iniciar tunel Cloudflare
echo [3/3] Abriendo tunel Cloudflare hacia http://127.0.0.1:9088...
"C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://127.0.0.1:9088
