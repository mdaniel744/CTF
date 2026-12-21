@echo off
setlocal
cd /d "%~dp0"
title CTF Container - local preview
set "NEXT_TELEMETRY_DISABLED=1"
set "CTF_STORE_LIVE=0"
where node.exe >nul 2>nul
if errorlevel 1 goto node_required
node -e "if (parseInt(process.versions.node,10)<24) process.exit(1)"
if errorlevel 1 goto node_required
if not exist "node_modules\next\dist\bin\next" (
  echo Installing the locked dependencies...
  call npm.cmd ci --prefer-offline --no-fund --no-audit
  if errorlevel 1 goto failed
)
node scripts\launch.mjs
if errorlevel 1 goto failed
exit /b 0
:node_required
echo Please install Node.js 24 or newer and restart Start-CTF.cmd.
pause
exit /b 1
:failed
echo The CTF preview could not be started. See the message above.
pause
exit /b 1
