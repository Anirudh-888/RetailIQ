@echo off
title RetailIQ Server
echo ==================================================================
echo  Starting RetailIQ System...
echo ==================================================================
if exist "%~dp0RetailIQ\backend\run_server.py" (
    cd /d "%~dp0RetailIQ\backend"
) else if exist "%~dp0backend\run_server.py" (
    cd /d "%~dp0backend"
) else (
    echo Could not find backend\run_server.py
    pause
    exit /b 1
)
python run_server.py
pause
