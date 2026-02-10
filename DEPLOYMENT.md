# 🚀 Full Stack Deployment Guide

## Architecture Overview

```
┌─────────────────┐         ┌──────────────────────┐
│  Your Windows   │         │   Raspberry Pi       │
│     PC          │  HTTP   │   (192.168.31.163)   │
│                 │ ◄─────► │                      │
│  Frontend       │         │  • Django Backend    │
│  (Next.js)      │         │  • Daphne ASGI       │
│  Port 3000      │         │  • Nginx Proxy       │
│                 │         │  • Redis             │
│                 │         │  • PostgreSQL        │
└─────────────────┘         └──────────────────────┘
                                      │
                                      │ (Optional)
                                      ▼
                            ┌──────────────────┐
                            │   Supabase       │
                            │   PostgreSQL     │
                            └──────────────────┘
```

## 📋 Complete Deployment Steps

### Part 1: Backend on Raspberry Pi

#### Step 1: Prepare Files for Transfer

All configuration files are ready in `backend/deploy/`:
- ✅ `setup-pi.sh` - Automated setup script
- ✅ `alumni-daphne.service` - Systemd service
- ✅ `nginx-alumni-connect` - Nginx configuration
- ✅ `.env.example` - Environment template (Supabase)
- ✅ `.env.local-db` - Environment template (Local DB)

#### Step 2: Transfer to Raspberry Pi

**Option A: Using Git (Recommended)**
```bash
# On Raspberry Pi
ssh zax@192.168.31.163
cd /home/zax
git clone <your-repository-url> alumni-connect
```

**Option B: Using SCP (Windows PowerShell)**
```powershell
# From this directory
scp -r C:\Users\Zax\Documents\Alumni-connect-web\backend zax@192.168.31.163:/home/zax/alumni-connect/
```

#### Step 3: Run Setup Script

```bash
# On Raspberry Pi
cd /home/zax/alumni-connect/backend
chmod +x deploy/setup-pi.sh
./deploy/setup-pi.sh
```

The script will guide you through:
1. System updates
2. Installing dependencies
3. Database choice (Supabase vs Local)
4. Environment configuration
5. Django setup
6. Service configuration

#### Step 4: Verify Backend is Running

```bash
# Check service status
sudo systemctl status alumni-daphne

# View logs
sudo journalctl -u alumni-daphne -f

# Test locally on Pi
curl http://localhost:8000

# Test from Windows
# In PowerShell:
Invoke-WebRequest http://192.168.31.163
```

---

### Part 2: Frontend Configuration

#### Step 1: Update API Configuration

Update your frontend to point to the Raspberry Pi:

**For Next.js (.env.local):**
```env
NEXT_PUBLIC_API_URL=http://192.168.31.163
NEXT_PUBLIC_WS_URL=ws://192.168.31.163
```

**Or in your API client:**
```typescript
// src/lib/api.ts or similar
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://192.168.31.163';
const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://192.168.31.163';
```

#### Step 2: Test Connection

```bash
cd frontend
npm run dev
```

Open http://localhost:3000 and verify:
- ✅ API calls work
- ✅ Authentication works
- ✅ WebSocket connections work (real-time chat)
- ✅ Media uploads work

---

## 🔧 Configuration Details

### Backend Environment Variables

**Using Supabase (Current Setup):**
```env
DJANGO_SECRET_KEY=<generated-automatically>
DJANGO_DEBUG=false
DJANGO_ALLOWED_HOSTS=192.168.31.163,localhost,127.0.0.1
DJANGO_CORS_ALLOWED_ORIGINS=http://192.168.31.163:3000,http://localhost:3000

DJANGO_DB_ENGINE=django.db.backends.postgresql
DJANGO_DB_NAME=postgres
DJANGO_DB_USER=postgres.tkdwhqrduqsjiwfuullz
DJANGO_DB_PASSWORD=<your-supabase-password>
DJANGO_DB_HOST=aws-1-ap-southeast-2.pooler.supabase.com
DJANGO_DB_PORT=5432
```

**Using Local PostgreSQL:**
```env
DJANGO_DB_ENGINE=django.db.backends.postgresql
DJANGO_DB_NAME=alumni_connect
DJANGO_DB_USER=alumni_user
DJANGO_DB_PASSWORD=<set-during-setup>
DJANGO_DB_HOST=localhost
DJANGO_DB_PORT=5432
```

### Services Running on Pi

| Service | Port | Purpose |
|---------|------|---------|
| Daphne (Django) | 8000 | ASGI application server |
| Nginx | 80 | Reverse proxy |
| Redis | 6379 | WebSocket channel layer |
| PostgreSQL | 5432 | Database (if local) |

---

## 🛠️ Management Commands

### Backend (on Raspberry Pi)

```bash
# SSH into Pi
ssh zax@192.168.31.163

# Navigate to project
cd /home/zax/alumni-connect/backend

# Activate virtual environment
source myenv/bin/activate

# View logs
sudo journalctl -u alumni-daphne -f

# Restart service
sudo systemctl restart alumni-daphne

# Run migrations
python manage.py migrate

# Create superuser
python manage.py createsuperuser

# Django shell
python manage.py shell

# Check database
python manage.py dbshell
```

### Frontend (on Windows)

```bash
cd frontend
npm run dev     # Development
npm run build   # Production build
npm start       # Production server
```

---

## 🔍 Troubleshooting

### Backend Issues

**Service won't start:**
```bash
sudo journalctl -u alumni-daphne -xe
sudo systemctl status alumni-daphne
```

**Can't connect from Windows:**
```bash
# On Pi, check firewall
sudo ufw status

# Check if service is listening
sudo netstat -tlnp | grep 8000

# Test Nginx
sudo nginx -t
sudo systemctl status nginx
```

**Database errors:**
```bash
# Check .env file
cat /home/zax/alumni-connect/backend/.env

# Test DB connection
python manage.py check --database default

# View migrations
python manage.py showmigrations
```

### Frontend Issues

**CORS errors:**
- Verify `DJANGO_CORS_ALLOWED_ORIGINS` in backend `.env`
- Check browser console for exact error
- Restart backend after changing CORS settings

**WebSocket errors:**
- Check Redis is running: `sudo systemctl status redis`
- Verify Nginx WebSocket config
- Check `/ws/` endpoint in backend logs

**API connection timeout:**
- Ping Pi: `ping 192.168.31.163`
- Check firewall on Pi
- Verify backend is running

---

## 🚀 Performance Tips

### 1. Optimize Database

**For Supabase:**
- Connection pooling is already configured
- Consider upgrading Supabase plan for more connections

**For Local PostgreSQL:**
```bash
# Optimize PostgreSQL
sudo nano /etc/postgresql/13/main/postgresql.conf

# Adjust these based on your Pi model:
shared_buffers = 256MB
effective_cache_size = 1GB
maintenance_work_mem = 64MB
```

### 2. Monitor Resources

```bash
# Install monitoring tools
sudo apt install htop iotop -y

# Check CPU/RAM
htop

# Check temperature
watch -n 2 vcgencmd measure_temp

# Check disk I/O
sudo iotop
```

### 3. Add Swap (if needed)

```bash
# For 2GB RAM models
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

---

## 🔒 Security Checklist

- [ ] Changed `DJANGO_SECRET_KEY` from default
- [ ] Set `DJANGO_DEBUG=false` in production
- [ ] Configured firewall with `ufw`
- [ ] `.env` file has 600 permissions
- [ ] Created strong superuser password
- [ ] Database password is secure
- [ ] Consider changing SSH port
- [ ] Setup fail2ban for brute force protection
- [ ] Regular system updates scheduled

---

## 📦 Updating Application

### Backend Updates

```bash
ssh zax@192.168.31.163
cd /home/zax/alumni-connect
git pull
cd backend
source myenv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py collectstatic --noinput
sudo systemctl restart alumni-daphne
```

### Frontend Updates

```bash
cd frontend
git pull
npm install
npm run build
```

---

## 🌐 Going Public (Optional)

### 1. Port Forwarding

Configure your router to forward port 80 to 192.168.31.163:80

### 2. Dynamic DNS (if no static IP)

Use services like:
- No-IP
- DuckDNS
- Dynu

### 3. SSL Certificate

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx -y

# Get certificate (requires domain)
sudo certbot --nginx -d yourdomain.com

# Auto-renewal
sudo systemctl enable certbot.timer
```

### 4. Update Configuration

```bash
# Update .env
DJANGO_ALLOWED_HOSTS=yourdomain.com,192.168.31.163
DJANGO_CORS_ALLOWED_ORIGINS=https://yourdomain.com

# Restart
sudo systemctl restart alumni-daphne
sudo systemctl restart nginx
```

---

## 📞 Quick Reference

**Backend:** http://192.168.31.163  
**Admin:** http://192.168.31.163/admin  
**API Docs:** http://192.168.31.163/api/  
**Frontend:** http://localhost:3000 (development)  

**SSH:** `ssh zax@192.168.31.163`  
**Logs:** `sudo journalctl -u alumni-daphne -f`  
**Restart:** `sudo systemctl restart alumni-daphne`  

---

## ✅ Deployment Checklist

### Pre-Deployment
- [ ] Backed up current database
- [ ] Tested locally
- [ ] Updated requirements.txt
- [ ] Committed all changes to git

### Deployment
- [ ] Files transferred to Pi
- [ ] Setup script completed successfully
- [ ] Environment variables configured
- [ ] Database migrated
- [ ] Static files collected
- [ ] Superuser created

### Post-Deployment
- [ ] Backend accessible from Windows
- [ ] Frontend connects to backend
- [ ] WebSockets working
- [ ] Media uploads working
- [ ] Admin panel accessible
- [ ] All API endpoints tested

### Monitoring
- [ ] Set up log monitoring
- [ ] Configure alerts (optional)
- [ ] Document any issues
- [ ] Plan backup strategy

---

**Ready to deploy! 🎉**

Run the setup script on your Pi and you'll be live in minutes!
