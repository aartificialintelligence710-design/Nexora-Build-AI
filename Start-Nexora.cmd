@echo off
setlocal
cd /d "%~dp0"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "PATH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;%PATH%"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 LTS from nodejs.org first.
 pause
 exit /b 1
)
echo Open http://127.0.0.1:3787 in Chrome. Press Ctrl+C to stop.
node server.js
pause
