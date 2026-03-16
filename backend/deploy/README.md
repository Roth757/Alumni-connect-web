# 🚀 Raspberry Pi Deployment Guide

This directory contains all the configuration files needed to deploy the Alumni Connect backend on your Raspberry Pi.

## 📋 Prerequisites

- Raspberry Pi (Pi 4 with 4GB+ RAM recommended)
- Raspberry Pi OS installed
- SSH access to your Pi
- Internet connection

## 🎯 Quick Start

### 1. Transfer Files to Raspberry Pi

From your Windows PC, transfer the project:

```bash
# Option A: Using git (recommended)
# On your Pi:
ssh zax@192.168.31.163
cd /home/zax
git clone <your-repo-url> alumni-connect

# Option B: Using SCP from Windows (in PowerShell)
scp -r C:\Users\Zax\Documents\Alumni-connect-web zax@192.168.31.163:/home/zax/alumni-connect
```

### 2. Run the Setup Script

On your Raspberry Pi:

```bash
cd /home/zax/alumni-connect/backend
chmod +x deploy/setup-pi.sh
./deploy/setup-pi.sh
```

The script will automatically:
- ✅ Install all system dependencies
- ✅ Create Python virtual environment
- ✅ Install Python packages
- ✅ Configure database (Supabase or local PostgreSQL)
- ✅ Run migrations
- ✅ Set up systemd service
- ✅ Configure Nginx
- ✅ Set up firewall

### 3. Update Your Frontend

On your Windows PC, update the frontend API URL:

```typescript
// In your frontend config or .env
NEXT_PUBLIC_API_URL=http://192.168.31.163
NEXT_PUBLIC_WS_URL=ws://192.168.31.163
```

## 📁 Files Included

- **setup-pi.sh** - Main automated setup script
- **alumni-daphne.service** - Systemd service for Daphne ASGI server
- **nginx-alumni-connect** - Nginx reverse proxy configuration
- **.env.example** - Environment variables (Supabase PostgreSQL)
- **.env.local-db** - Environment variables (Local PostgreSQL)

## 🔧 Manual Setup (if you prefer)

If you want to set up manually instead of using the script:

### 1. Install Dependencies

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install python3-pip python3-venv nginx redis-server git postgresql -y
```

### 2. Setup Project

```bash
cd /home/zax/alumni-connect/backend
python3 -m venv myenv
source myenv/bin/activate
pip install -r requirements.txt
pip install channels-redis
```

### 3. Configure Environment

```bash
cp deploy/.env.example .env
nano .env  # Edit with your settings
chmod 600 .env
```

Generate a secret key:
```bash
python -c 'from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())'
```

### 4. Database Setup

**For Local PostgreSQL:**
```bash
sudo -u postgres psql
CREATE DATABASE alumni_connect;
CREATE USER alumni_user WITH PASSWORD 'your-password';
GRANT ALL PRIVILEGES ON DATABASE alumni_connect TO alumni_user;
\q
```

**For Supabase:** Just update .env with your existing credentials

### 5. Run Migrations

```bash
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py createsuperuser
```

### 6. Setup Systemd Service

```bash
sudo cp deploy/alumni-daphne.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable alumni-daphne
sudo systemctl start alumni-daphne
```

### 7. Setup Nginx

```bash
sudo cp deploy/nginx-alumni-connect /etc/nginx/sites-available/alumni-connect
sudo ln -s /etc/nginx/sites-available/alumni-connect /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl restart nginx
```

## 🛠️ Useful Commands

### Service Management
```bash
# View logs
sudo journalctl -u alumni-daphne -f

# Restart service
sudo systemctl restart alumni-daphne

# Check status
sudo systemctl status alumni-daphne

# Stop service
sudo systemctl stop alumni-daphne
```

### Database Management
```bash
# Run migrations
python manage.py migrate

# Create superuser
python manage.py createsuperuser

# Access database shell
python manage.py dbshell
```

### Media Recovery and Audit
```bash
# Create a timestamped media backup archive
./deploy/backup-media.sh

# Scan DB media references and export missing-file reports
python manage.py audit_media_references \
  --output-json /tmp/media-audit.json \
  --output-csv /tmp/media-missing.csv

# Focus only on post uploads paths
python manage.py audit_media_references --path-prefix uploads/
```

### Nginx
```bash
# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx

# View Nginx logs
sudo tail -f /var/log/nginx/error.log
```

## 🔍 Troubleshooting

### Service won't start
```bash
# Check logs
sudo journalctl -u alumni-daphne -xe

# Check if port 8000 is in use
sudo lsof -i :8000

# Check Python path
which python
```

### Database connection issues
```bash
# Test PostgreSQL connection
psql -U alumni_user -d alumni_connect -h localhost

# Check PostgreSQL is running
sudo systemctl status postgresql
```

### Permission issues
```bash
# Fix media directory permissions
sudo chown -R zax:zax /home/zax/alumni-connect/backend/media

# Fix .env permissions
chmod 600 /home/zax/alumni-connect/backend/.env
```

### Media 404 after deployment
```bash
# 1) Audit DB references vs disk files
python manage.py audit_media_references --path-prefix uploads/

# 2) Restore media from latest archive backup
cd /home/zax/alumni-connect
mkdir -p backend/media
tar -xzf /home/zax/alumni-connect/backups/media/media_YYYYMMDD_HHMMSS.tar.gz -C backend/media

# 3) Re-run audit to verify missing entries are gone
python manage.py audit_media_references --path-prefix uploads/
```

### Can't access from Windows PC
```bash
# Check firewall
sudo ufw status

# Check if service is listening
sudo netstat -tlnp | grep 8000

# Check Nginx configuration
sudo nginx -t
```

## 🚀 Performance Optimization

### 1. Use Redis for Channel Layers

Already configured in setup script. Verify in settings:

```python
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {"hosts": [("127.0.0.1", 6379)]},
    }
}
```

### 2. Add Swap Space (for 2GB RAM models)

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

### 3. Monitor Resources

```bash
# CPU and memory
htop

# Temperature
vcgencmd measure_temp

# Disk usage
df -h
```

## 🔒 Security Enhancements

### 1. Change Default SSH Port
```bash
sudo nano /etc/ssh/sshd_config
# Change Port 22 to something else
sudo systemctl restart ssh
```

### 2. Setup Fail2Ban
```bash
sudo apt install fail2ban -y
sudo systemctl enable fail2ban
```

### 3. Regular Updates
```bash
sudo apt update && sudo apt upgrade -y
```

## 📦 Updating Your Application

```bash
cd /home/zax/alumni-connect
# Preferred: run the scripted update (creates media backup first)
cd backend
./deploy/update.sh
```

## 🌐 Domain Setup (Optional)

If you get a domain name:

1. Point your domain's A record to your public IP
2. Update `.env`:
   ```env
   DJANGO_ALLOWED_HOSTS=yourdomain.com,192.168.31.163
   ```
3. Update Nginx config with your domain
4. Setup SSL:
   ```bash
   sudo apt install certbot python3-certbot-nginx -y
   sudo certbot --nginx -d yourdomain.com
   ```

## 📞 Support

If you encounter issues:
1. Check logs: `sudo journalctl -u alumni-daphne -f`
2. Check Nginx logs: `sudo tail -f /var/log/nginx/error.log`
3. Verify database connection in `.env`
4. Ensure all services are running: `systemctl status`

---

**Your backend will be accessible at:** `http://192.168.31.163`  
**Admin panel:** `http://192.168.31.163/admin`
