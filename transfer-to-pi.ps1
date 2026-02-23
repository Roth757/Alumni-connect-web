# PowerShell script to transfer files to Raspberry Pi
# Run this from: C:\Users\Zax\Documents\Alumni-connect-web

Write-Host "🚀 Alumni Connect - Transfer to Raspberry Pi" -ForegroundColor Green
Write-Host "=============================================" -ForegroundColor Green
Write-Host ""

$PI_USER = "zax"
$PI_IP = "192.168.31.163"
$PI_PATH = "/home/zax/alumni-connect"
$LOCAL_PATH = "C:\Users\Zax\Documents\Alumni-connect-web"

Write-Host "Settings:" -ForegroundColor Yellow
Write-Host "  From: $LOCAL_PATH"
Write-Host "  To: $PI_USER@$PI_IP:$PI_PATH"
Write-Host ""

# Check if we can reach the Pi
Write-Host "Checking connection to Raspberry Pi..." -ForegroundColor Cyan
$pingResult = Test-Connection -ComputerName $PI_IP -Count 1 -Quiet

if (-not $pingResult) {
    Write-Host "❌ Cannot reach Raspberry Pi at $PI_IP" -ForegroundColor Red
    Write-Host "Please check:" -ForegroundColor Yellow
    Write-Host "  1. Pi is powered on"
    Write-Host "  2. Pi is connected to network"
    Write-Host "  3. IP address is correct"
    exit 1
}

Write-Host "✅ Raspberry Pi is reachable" -ForegroundColor Green
Write-Host ""

# Ask what to transfer
Write-Host "What would you like to transfer?" -ForegroundColor Yellow
Write-Host "1. Backend only (faster, recommended for updates)"
Write-Host "2. Entire project"
Write-Host "3. Just deployment files"
$choice = Read-Host "Enter choice (1-3)"

switch ($choice) {
    "1" {
        Write-Host "Transferring backend directory..." -ForegroundColor Cyan
        scp -r "$LOCAL_PATH\backend" "${PI_USER}@${PI_IP}:${PI_PATH}/"
    }
    "2" {
        Write-Host "Transferring entire project..." -ForegroundColor Cyan
        scp -r "$LOCAL_PATH\*" "${PI_USER}@${PI_IP}:${PI_PATH}/"
    }
    "3" {
        Write-Host "Transferring deployment files only..." -ForegroundColor Cyan
        scp -r "$LOCAL_PATH\backend\deploy" "${PI_USER}@${PI_IP}:${PI_PATH}/backend/"
    }
    default {
        Write-Host "Invalid choice" -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "✅ Transfer complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. SSH into your Pi: ssh $PI_USER@$PI_IP"
Write-Host "2. Navigate: cd $PI_PATH/backend"
Write-Host "3. Make script executable: chmod +x deploy/setup-pi.sh"
Write-Host "4. Run setup: ./deploy/setup-pi.sh"
Write-Host ""
Write-Host "Or run update if already set up: ./deploy/update.sh"
Write-Host ""

$runSSH = Read-Host "Connect to Pi now? (y/n)"
if ($runSSH -eq "y") {
    ssh "${PI_USER}@${PI_IP}"
}
