@echo off
setlocal
cd /d "%~dp0"

:: Check for admin rights and auto-elevate
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ========================================================
    echo   Requesting Administrator permission...
    echo ========================================================
    powershell -Command "Start-Process cmd -ArgumentList '/c \"\"%~f0\"\"' -Verb RunAs"
    exit /b
)

echo ========================================================
echo   AirDesk Virtual Display 2 Setup
echo ========================================================
set VDD_DIR=%~dp0virtual_display_bin\VirtualDisplayDriver

echo [1/2] Installing Driver Certificate...
certutil -addstore -f root "%VDD_DIR%\Virtual_Display_Driver.cer"
certutil -addstore -f TrustedPublisher "%VDD_DIR%\Virtual_Display_Driver.cer"

echo [2/2] Registering Driver with Windows DriverStore...
pnputil.exe /add-driver "%VDD_DIR%\MttVDD.inf" /install

echo.
echo ========================================================
echo   Virtual Display Driver package is ready!
echo ========================================================
echo.
echo To activate Display 2 in Windows:
echo 1. Press Win + R, type devmgmt.msc, and press Enter.
echo 2. Click your PC name at the top.
echo 3. Click menu 'Action' -> 'Add legacy hardware'.
echo 4. Select 'Install the hardware that I manually select (Advanced)' -> Next.
echo 5. Select 'Display adapters' -> Next.
echo 6. Click 'Have Disk...' -> Browse to:
echo    %VDD_DIR%\MttVDD.inf
echo 7. Click OK -> Next -> Finish.
echo.
echo Once completed, Windows Display Settings will show:
echo [ 1 ] and [ 2 ]
echo.
echo Then you can drag any window past the right edge to your phone!
pause
