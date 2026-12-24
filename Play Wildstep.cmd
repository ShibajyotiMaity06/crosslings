@echo off
cd /d "%~dp0"
if not exist node_modules\vite\bin\vite.js call npm.cmd ci
powershell.exe -NoProfile -Command "try { $page=Invoke-WebRequest 'http://localhost:5173' -UseBasicParsing -TimeoutSec 2; if ($page.Content.Contains('Wildstep')) { exit 0 } } catch { }; exit 1"
if not errorlevel 1 (
  start "" "http://localhost:5173"
  exit /b
)
call npm.cmd run play
pause
