@echo off
setlocal
echo ===================================================
echo   EduTrack - Project Setup (Python Django + React)
echo ===================================================

if not exist "backend\.env" (
    echo [1/3] Creating backend\.env from backend\.env.example...
    copy "backend\.env.example" "backend\.env" >nul
    echo IMPORTANT: Update DB_PASSWORD in backend\.env if your MySQL requires a password.
) else (
    echo [1/3] Found existing backend\.env.
)

echo [2/3] Installing Python Django backend dependencies...
pip install -r backend\requirements.txt
if errorlevel 1 (
    echo ERROR: pip install failed.
    pause
    exit /b 1
)

echo [3/3] Installing frontend dependencies...
pushd frontend
call npm install
if errorlevel 1 (
    popd
    echo ERROR: Frontend npm install failed.
    pause
    exit /b 1
)
popd

echo.
echo ===================================================
echo   EduTrack Setup Complete! Run start.bat next.
echo ===================================================
pause
