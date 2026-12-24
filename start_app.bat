@echo off
setlocal EnableDelayedExpansion
title Ghost Population Intelligence - Portable Launcher

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

echo ==================================================
echo   Ghost Population Intelligence - Portable Start
echo ==================================================
echo.

REM 1. Check Node.js / npm
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js / npm was not found on PATH.
    echo Please install Node.js LTS from https://nodejs.org/ and re-run start_app.bat.
    pause
    exit /b 1
)

REM 2. Locate or create project .venv
set "VENV_PYTHON=%ROOT_DIR%\.venv\Scripts\python.exe"
if exist "%VENV_PYTHON%" goto :have_venv

set "SYS_PYTHON="
REM Check standard Python launcher and non-WindowsApps python executables
py -3 --version >nul 2>&1
if not errorlevel 1 (
    for /f "delims=" %%P in ('py -3 -c "import sys; print(sys.executable)" 2^>nul') do set "SYS_PYTHON=%%P"
)

if not defined SYS_PYTHON (
    for /f "delims=" %%P in ('where python 2^>nul') do (
        echo %%P | findstr /I "WindowsApps" >nul
        if errorlevel 1 (
            if not defined SYS_PYTHON set "SYS_PYTHON=%%P"
        )
    )
)

if not defined SYS_PYTHON (
    if exist "%LOCALAPPDATA%\Python\bin\python.exe" set "SYS_PYTHON=%LOCALAPPDATA%\Python\bin\python.exe"
)

if not defined SYS_PYTHON (
    for /d %%D in ("%LOCALAPPDATA%\Programs\Python\Python3*") do (
        if exist "%%D\python.exe" (
            if not defined SYS_PYTHON set "SYS_PYTHON=%%D\python.exe"
        )
    )
)

if not defined SYS_PYTHON (
    echo [ERROR] No working Python 3.11+ installation found.
    echo Install Python 3.12 from https://www.python.org/downloads/ ^(check "Add python.exe to PATH"^).
    pause
    exit /b 1
)

echo [Setup] Creating virtual environment in .venv using:
echo         %SYS_PYTHON%
"%SYS_PYTHON%" -m venv "%ROOT_DIR%\.venv"
if errorlevel 1 (
    echo [ERROR] Failed to create .venv virtual environment.
    pause
    exit /b 1
)

:have_venv
echo [1/5] Checking Python backend dependencies...
"%VENV_PYTHON%" -c "import fastapi, uvicorn, pandas, numpy, scipy, sklearn, httpx" >nul 2>&1
if errorlevel 1 (
    echo       Installing packages from requirements.txt...
    "%VENV_PYTHON%" -m pip install --upgrade pip
    "%VENV_PYTHON%" -m pip install -r "%ROOT_DIR%\requirements.txt"
    if errorlevel 1 (
        echo [ERROR] Failed to install backend dependencies.
        pause
        exit /b 1
    )
)

echo [2/5] Checking local environment files...
if not exist "%ROOT_DIR%\.env" (
    if exist "%ROOT_DIR%\.env.example" (
        copy /Y "%ROOT_DIR%\.env.example" "%ROOT_DIR%\.env" >nul
        echo       Created .env from .env.example
    )
)
if not exist "%ROOT_DIR%\frontend\.env" (
    if exist "%ROOT_DIR%\frontend\.env.example" (
        copy /Y "%ROOT_DIR%\frontend\.env.example" "%ROOT_DIR%\frontend\.env" >nul
        echo       Created frontend\.env from frontend\.env.example
    )
)

echo [3/5] Checking frontend node_modules...
if not exist "%ROOT_DIR%\frontend\node_modules" (
    echo       Installing frontend packages via npm install...
    pushd "%ROOT_DIR%\frontend"
    call npm install
    if errorlevel 1 (
        popd
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
    popd
)

echo [4/5] Starting FastAPI Backend on http://127.0.0.1:8000 ...
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
    start "GPI Backend (Port 8000)" cmd /k "cd /d "%ROOT_DIR%" && "%VENV_PYTHON%" -m uvicorn backend.api.app:app --host 127.0.0.1 --port 8000"
) else (
    echo       Port 8000 already listening; skipping duplicate backend launch.
)

echo [5/5] Starting Vite Frontend on http://127.0.0.1:5173 ...
netstat -ano | findstr ":5173 " | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
    start "GPI Frontend (Port 5173)" cmd /k "cd /d "%ROOT_DIR%\frontend" && set VITE_HTTPS=false && npm run dev -- --host 127.0.0.1 --port 5173"
) else (
    echo       Port 5173 already listening; skipping duplicate frontend launch.
)

echo.
echo Waiting for servers to initialize...
timeout /t 4 /nobreak >nul
start "" "http://127.0.0.1:5173/"

echo.
echo ==================================================
echo   Frontend: http://127.0.0.1:5173/
echo   Backend:  http://127.0.0.1:8000/docs
echo ==================================================
echo.
pause
