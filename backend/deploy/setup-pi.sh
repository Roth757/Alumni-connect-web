#!/bin/bash
# Alumni Connect Raspberry Pi Setup Script
# Run this script on your Raspberry Pi

set -e  # Exit on error

echo "🚀 Alumni Connect Backend - Raspberry Pi Setup"
echo "=============================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if running on Pi as user zax
if [ "$USER" != "zax" ]; then
    echo -e "${YELLOW}Warning: This script expects to run as user 'zax'${NC}"
    echo "Current user: $USER"
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Update system
echo -e "${GREEN}[1/10] Updating system packages...${NC}"
sudo apt update && sudo apt upgrade -y

# Install dependencies
echo -e "${GREEN}[2/10] Installing system dependencies...${NC}"
sudo apt install -y python3-pip python3-venv python3-dev \
    nginx redis-server git postgresql postgresql-contrib \
    libpq-dev build-essential

# Check if project directory exists
PROJECT_DIR="/home/zax/alumni-connect"
if [ ! -d "$PROJECT_DIR" ]; then
    echo -e "${YELLOW}Project directory not found at $PROJECT_DIR${NC}"
    read -p "Clone from git? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        read -p "Enter git repository URL: " REPO_URL
        cd /home/zax
        git clone "$REPO_URL" alumni-connect
    else
        echo -e "${RED}Please upload your project to $PROJECT_DIR first${NC}"
        exit 1
    fi
fi

cd $PROJECT_DIR/backend

# Create virtual environment
echo -e "${GREEN}[3/10] Creating Python virtual environment...${NC}"
if [ ! -d "myenv" ]; then
    python3 -m venv myenv
fi

# Activate virtual environment and install packages
echo -e "${GREEN}[4/10] Installing Python dependencies...${NC}"
source myenv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
pip install channels-redis  # For better WebSocket performance

# Setup environment file
echo -e "${GREEN}[5/10] Setting up environment configuration...${NC}"
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}Choose your database setup:${NC}"
    echo "1) Keep using Supabase (remote PostgreSQL)"
    echo "2) Use local PostgreSQL on this Pi"
    read -p "Enter choice (1 or 2): " DB_CHOICE
    
    if [ "$DB_CHOICE" == "1" ]; then
        cp .env.example .env
        echo -e "${YELLOW}Please edit .env and add your Supabase password${NC}"
        echo "Run: nano .env"
    else
        # Setup local PostgreSQL
        echo -e "${GREEN}Setting up local PostgreSQL...${NC}"
        read -sp "Enter password for database user 'alumni_user': " DB_PASSWORD
        echo
        
        sudo -u postgres psql << EOF
CREATE DATABASE alumni_connect;
CREATE USER alumni_user WITH PASSWORD '$DB_PASSWORD';
ALTER ROLE alumni_user SET client_encoding TO 'utf8';
ALTER ROLE alumni_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE alumni_user SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE alumni_connect TO alumni_user;
EOF
        
        cp .env.local-db .env
        sed -i "s/change-this-password/$DB_PASSWORD/" .env
    fi
    
    # Generate secret key
    SECRET_KEY=$(python3 -c 'from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())')
    sed -i "s/your-secret-key-here-change-this/$SECRET_KEY/" .env
    
    chmod 600 .env
    echo -e "${GREEN}Environment file created and secured${NC}"
else
    echo -e "${YELLOW}.env file already exists, skipping...${NC}"
fi

# Run migrations
echo -e "${GREEN}[6/10] Running database migrations...${NC}"
python manage.py migrate

# Collect static files
echo -e "${GREEN}[7/10] Collecting static files...${NC}"
python manage.py collectstatic --noinput

# Create superuser
echo -e "${GREEN}[8/10] Creating Django superuser...${NC}"
echo -e "${YELLOW}You can skip this if you already have one${NC}"
python manage.py createsuperuser || true

# Setup systemd service
echo -e "${GREEN}[9/10] Setting up systemd service...${NC}"
sudo cp deploy/alumni-daphne.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable alumni-daphne
sudo systemctl start alumni-daphne
sudo systemctl status alumni-daphne --no-pager

# Setup nginx
echo -e "${GREEN}[10/10] Configuring Nginx...${NC}"
sudo cp deploy/nginx-alumni-connect /etc/nginx/sites-available/alumni-connect
sudo ln -sf /etc/nginx/sites-available/alumni-connect /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default  # Remove default site
sudo nginx -t
sudo systemctl restart nginx

# Setup firewall
echo -e "${GREEN}Setting up firewall...${NC}"
sudo ufw allow 22/tcp   # SSH
sudo ufw allow 80/tcp   # HTTP
sudo ufw allow 443/tcp  # HTTPS
echo "y" | sudo ufw enable || true

# Create media and backup directories
mkdir -p media/profile-media
mkdir -p /home/zax/alumni-connect/backups/media

echo ""
echo -e "${GREEN}=============================================="
echo "✅ Setup Complete!"
echo "==============================================
${NC}"
echo ""
echo "Your backend is now running at:"
echo "  http://192.168.31.163"
echo ""
echo "Useful commands:"
echo "  View logs:    sudo journalctl -u alumni-daphne -f"
echo "  Restart:      sudo systemctl restart alumni-daphne"
echo "  Stop:         sudo systemctl stop alumni-daphne"
echo "  Check status: sudo systemctl status alumni-daphne"
echo ""
echo "Next steps:"
echo "1. Update your frontend API URL to: http://192.168.31.163"
echo "2. Test the connection from your Windows PC"
echo "3. Access Django admin at: http://192.168.31.163/admin"
echo ""
