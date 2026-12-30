@echo off
setlocal
cd /d "%~dp0"
echo.
echo ========================================
echo   Nouralya GRC - Clinic risk and compliance workspace
echo ========================================
echo.
if not exist ".venv\Scripts\python.exe" (
  echo Creating Python virtual environment...
  py -3 -m venv .venv
  if errorlevel 1 goto error
)
".venv\Scripts\python.exe" -c "import flask" >nul 2>&1
if errorlevel 1 (
  echo Installing Flask - internet access required for the first run...
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 goto error
)
echo.
echo Open http://127.0.0.1:5000 in your browser
echo Keep this window open. Press Ctrl+C to stop.
echo.
".venv\Scripts\python.exe" app.py
if errorlevel 1 goto error
pause
exit /b 0
:error
echo.
echo Startup failed. Check Python installation, internet access, or whether port 5000 is already in use.
pause
exit /b 1
