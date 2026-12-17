@echo off
setlocal
echo ===================================================
echo   EduTrack - Setup (Python Django + SQLite + HTML/BS5)
echo ===================================================

echo [1/2] Installing Python Django dependencies...
pip install -r backend\requirements.txt
if errorlevel 1 (
    echo ERROR: pip install failed.
    pause
    exit /b 1
)

echo [2/2] Initializing and seeding SQLite database (backend\db.sqlite3)...
python database\init_sqlite.py
if errorlevel 1 (
    echo ERROR: SQLite initialization failed.
    pause
    exit /b 1
)

echo.
echo ===================================================
echo   EduTrack Setup Complete! Run start.bat next.
echo ===================================================
pause
