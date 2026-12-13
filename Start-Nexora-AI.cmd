@echo off
setlocal
cd /d "%~dp0"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "PATH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;%PATH%"
where node >nul 2>&1
if errorlevel 1 (
 echo Node 24 is required. See README.md.
 pause
 exit /b 1
)
echo Starting the optional local Qwen model on 127.0.0.1:1234.
echo Close the studio with Ctrl+C when finished.
node start-ai.js
pause
