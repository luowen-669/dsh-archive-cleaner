@echo off
setlocal
rem Double-click (no arguments): open the standalone updater window.
if "%~1"=="" (
  start "" powershell -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File "%~dp0Update-ArchiveCleaner.ps1" -Gui
  exit /b 0
)
rem With arguments: console mode, e.g. Update-ArchiveCleaner.cmd -Check -Json
powershell -NoProfile -ExecutionPolicy Bypass -STA -File "%~dp0Update-ArchiveCleaner.ps1" %*
exit /b %ERRORLEVEL%
