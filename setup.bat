@echo off
setlocal
echo ===================================================
echo   EduTrack - Project Setup (Install, DB, Seed)
echo ===================================================

if not exist "backend\.env" (
    echo [1/4] Creating backend\.env from backend\.env.example...
    copy "backend\.env.example" "backend\.env" >nul
    echo IMPORTANT: Update DB_PASSWORD in backend\.env if your MySQL requires a password.
) else (
    echo [1/4] Found existing backend\.env.
)

echo [2/4] Installing backend dependencies...
pushd backend
call npm install
if errorlevel 1 (
    popd
    echo ERROR: Backend npm install failed.
    pause
    exit /b 1
)
popd

echo [3/4] Installing frontend dependencies...
pushd frontend
call npm install
if errorlevel 1 (
    popd
    echo ERROR: Frontend npm install failed.
    pause
    exit /b 1
)
popd

echo [4/4] Creating database, applying schema.sql, and seeding demo data...
node database\init-db.js
if errorlevel 1 (
    echo ERROR: Database setup failed. Verify DB credentials in backend\.env and ensure MySQL is running.
    pause
    exit /b 1
)

echo.
echo ===================================================
echo   EduTrack Setup Complete! Run start.bat next.
echo ===================================================
pause
