@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 app.py
  if errorlevel 1 pause
  exit /b
)
where python >nul 2>nul
if not errorlevel 1 (
  python app.py
  if errorlevel 1 pause
  exit /b
)
echo Python 3.10 oder neuer wird benoetigt.
echo Download: https://www.python.org/downloads/
pause
