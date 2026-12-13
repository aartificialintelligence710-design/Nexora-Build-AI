@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 LTS from nodejs.org first.
 pause
 exit /b 1
)
echo Open http://127.0.0.1:3787 in Chrome. Press Ctrl+C to stop.
node server.js
pause
