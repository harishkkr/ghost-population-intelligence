@echo off
setlocal
title Ghost Population Intelligence - Launcher

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

set "PYTHON_EXE=C:\Users\Harishkumar\AppData\Local\Python\bin\python.exe"
if not exist "%PYTHON_EXE%" set "PYTHON_EXE=python"

echo ==================================================
echo   Ghost Population Intelligence - One-Click Start
echo ==================================================
echo.
echo [1/3] Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "GPI Backend (Port 8000)" cmd /k "cd /d "%ROOT_DIR%" && "%PYTHON_EXE%" -m uvicorn backend.api.app:app --host 127.0.0.1 --port 8000"

echo [2/3] Starting Vite Frontend on https://0.0.0.0:5173 ...
start "GPI Frontend (Port 5173)" cmd /k "cd /d "%ROOT_DIR%\frontend" && npm run dev -- --host 0.0.0.0 --port 5173"

echo [3/3] Waiting for servers to initialize...
timeout /t 4 /nobreak >nul
start "" "https://127.0.0.1:5173/"

echo.
echo Both servers are launching in separate windows.
echo Laptop URL:  https://127.0.0.1:5173/
echo Mobile LAN:  https://^<YOUR-LAN-IP^>:5173/mobile-camera
echo Backend API: http://127.0.0.1:8000/docs
echo.
pause
