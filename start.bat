@echo off
setlocal
echo ===================================================
echo   Starting EduTrack Backend (5000) & Frontend (5173)
echo ===================================================

start "EduTrack Backend (Port 5000)" cmd /k "cd /d "%~dp0backend" && npm run dev"
timeout /t 3 /nobreak >nul
start "EduTrack Frontend (Port 5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev"
timeout /t 3 /nobreak >nul

echo Opening http://localhost:5173 in default browser...
start "" "http://localhost:5173"
