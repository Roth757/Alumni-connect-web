@echo off
REM Transfer updated files to Raspberry Pi
REM Run this from Windows PowerShell when you make code changes

echo Transferring files to Raspberry Pi...
echo.

REM Option 1: Transfer entire backend directory
scp -r backend zax@192.168.31.163:/home/zax/alumni-connect/

echo.
echo Files transferred!
echo.
echo Now SSH into your Pi and run:
echo   ssh zax@192.168.31.163
echo   cd /home/zax/alumni-connect/backend
echo   chmod +x deploy/update.sh
echo   ./deploy/update.sh
echo.
pause
