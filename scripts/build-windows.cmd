@echo off
rem Builds the Windows installer: web build -> copy into apps/desktop/web -> electron-builder (NSIS).
rem Double-click this file, or run it from any terminal. Output: build\Sketchmon Setup <version>.exe
setlocal
cd /d "%~dp0.."
if not exist "build\logs" mkdir "build\logs"
set "LOG=%CD%\build\logs\build-windows.log"
echo Building Sketchmon for Windows. This takes a few minutes; the log is in build\logs\build-windows.log
echo START %DATE% %TIME%> "%LOG%"
call node -v>> "%LOG%" 2>&1
call npm run windows:exe>> "%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
echo EXIT=%RC%>> "%LOG%"
if "%RC%"=="0" (echo Done. Installer is in build) else (echo Build failed with code %RC%. See the log.)
pause
