@echo off
setlocal
echo ===================================================
echo   Starting EduTrack (Django + SQLite + Bootstrap 5)
echo ===================================================

start "EduTrack Server (Port 5000)" cmd /k "cd /d "%~dp0backend" && python manage.py runserver 127.0.0.1:5000"
timeout /t 3 /nobreak >nul

echo Opening http://127.0.0.1:5000 in default browser...
start "" "http://127.0.0.1:5000"
