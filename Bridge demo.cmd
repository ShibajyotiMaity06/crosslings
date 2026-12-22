@echo off
setlocal
cd /d "%~dp0"
title Crosslings
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Install the free Node.js 24 LTS release first, then open this launcher again.
  pause
  exit /b 1
)
if not exist "node_modules\vite\package.json" (
  echo Setting up the free game packages...
  call npm.cmd ci --no-fund --no-audit
  if errorlevel 1 goto problem
)
node.exe tools\play.mjs --pair %*
if errorlevel 1 goto problem
exit /b 0
:problem
echo Crosslings could not start. Check the message above.
pause
exit /b 1
