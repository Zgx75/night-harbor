@echo off
setlocal
cd /d "%~dp0"
where.exe node >nul 2>&1
if errorlevel 1 (
  echo Night Harbor needs Node.js 22.13 or newer. Please install Node.js and open this file again.
  pause
  exit /b 1
)
node scripts\start-demo.mjs --memory --open
if errorlevel 1 pause
endlocal
