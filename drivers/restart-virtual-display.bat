@echo off
setlocal
cd /d "%~dp0"

:: Auto-elevate to Administrator
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ========================================================
    echo   Requesting Administrator permission...
    echo ========================================================
    powershell -Command "Start-Process cmd -ArgumentList '/c \"\"%~f0\"\"' -Verb RunAs"
    exit /b
)

echo ========================================================
echo   Restarting AirDesk Virtual Display 2 (1920x1080)
echo ========================================================
echo.

echo [1/3] Copying clean 1080p settings to C:\VirtualDisplayDriver...
copy /y "%~dp0..\..\..\VirtualDisplayDriver\vdd_settings.xml" "C:\VirtualDisplayDriver\vdd_settings.xml" >nul 2>&1

echo [2/3] Restarting Virtual Display Driver device in Windows...
pnputil.exe /restart-device "ROOT\DISPLAY\0000"

timeout /t 2 >nul

echo [3/3] Switching Windows Display mode to EXTEND...
DisplaySwitch.exe /extend

echo.
echo ========================================================
echo   Virtual Display 2 has been refreshed!
echo ========================================================
echo.
echo Check Windows Display Settings:
echo Press Win + P on your keyboard and verify 'Extend' is selected.
echo.
pause
