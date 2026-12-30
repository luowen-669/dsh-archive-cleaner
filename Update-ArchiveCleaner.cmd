@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update-ArchiveCleaner.ps1" %*
set "CODE=%ERRORLEVEL%"
echo.
echo %CMDCMDLINE% | find /i "%~nx0" >nul
if not errorlevel 1 pause
exit /b %CODE%
