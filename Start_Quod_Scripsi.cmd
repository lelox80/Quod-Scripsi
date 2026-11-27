@echo off
setlocal
cd /d "%~dp0"

py -3 -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>nul
if not errorlevel 1 goto use_launcher
python -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>nul
if not errorlevel 1 goto use_python

echo Python 3.10 oder neuer wird benoetigt.
echo Download: https://www.python.org/downloads/windows/
pause
exit /b 1

:use_launcher
py -3 app.py %*
goto finished

:use_python
python app.py %*

:finished
set "QUOD_START_EXIT=%ERRORLEVEL%"
if not "%QUOD_START_EXIT%"=="0" pause
exit /b %QUOD_START_EXIT%
