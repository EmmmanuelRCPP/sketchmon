@echo off
rem Builds the signed Android release APK: web build -> cap sync -> keystore (first run only) -> Gradle assembleRelease.
rem Needs Android Studio (Otter 2025.2.1+) installed and opened once so it downloads the SDK.
rem Double-click this file, or run it from any terminal. Output: build\Sketchmon-<version>.apk
setlocal
cd /d "%~dp0.."
if not exist "build\logs" mkdir "build\logs"
set "LOG=%CD%\build\logs\build-android.log"
echo Building Sketchmon for Android. The first run downloads Gradle and takes 5-10 minutes; the log is in build\logs\build-android.log
echo START %DATE% %TIME%> "%LOG%"
call node -v>> "%LOG%" 2>&1
rem Gradle needs ~2 GB free on the drive with %USERPROFILE%\.gradle (SDK parts, libraries, JDK 21, build output).
for /f %%G in ('powershell -NoProfile -Command "[math]::Floor((Get-PSDrive %USERPROFILE:~0,1%).Free/1GB)"') do set "FREEGB=%%G"
echo Free space on %USERPROFILE:~0,1%: %FREEGB% GB>> "%LOG%"
if defined FREEGB if %FREEGB% LSS 2 (
  echo WARNING: only %FREEGB% GB free on drive %USERPROFILE:~0,1%:. The build needs about 2 GB. Free some space first.
  echo WARNING: low disk space ^(%FREEGB% GB^)>> "%LOG%"
  pause
)
call npm run android:setup>> "%LOG%" 2>&1
if errorlevel 1 goto :failed
if not exist "apps\web\android\keystore.properties" (
  echo Creating the release signing key. Back up apps\web\android\sketchmon.jks and keystore.properties afterwards.
  call node apps\web\scripts\android.mjs keystore>> "%LOG%" 2>&1
  if errorlevel 1 goto :failed
)
call npm run android:apk>> "%LOG%" 2>&1
if errorlevel 1 goto :failed
echo EXIT=0>> "%LOG%"
echo Done. APK is in build
pause
exit /b 0
:failed
echo EXIT=1>> "%LOG%"
echo Build failed. See build\logs\build-android.log
pause
exit /b 1
