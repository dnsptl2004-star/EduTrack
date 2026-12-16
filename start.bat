@echo off
setlocal
echo ===================================================
echo   Starting EduTrack Django (5000) ^& React (5173)
echo ===================================================

start "EduTrack Django API (Port 5000)" cmd /k "cd /d "%~dp0backend" && python manage.py runserver 127.0.0.1:5000"
timeout /t 3 /nobreak >nul
start "EduTrack Frontend (Port 5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev"
timeout /t 3 /nobreak >nul

echo Opening http://localhost:5173 in default browser...
start "" "http://localhost:5173"
