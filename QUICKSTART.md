# 🎯 Quick Start - Deploy to Raspberry Pi

## For the Impatient 😄

### Step 1: Transfer to Pi (Windows)

**Option A: Git (Recommended)**
```bash
# Push your code to GitHub/GitLab first, then on Pi:
ssh zax@192.168.31.163
git clone https://github.com/yourusername/alumni-connect.git /home/zax/alumni-connect
```

**Option B: Direct Transfer (PowerShell)**
```powershell
scp -r C:\Users\Zax\Documents\Alumni-connect-web\backend zax@192.168.31.163:/home/zax/alumni-connect/
```

### Step 2: Run Setup (On Pi)

```bash
ssh zax@192.168.31.163
cd /home/zax/alumni-connect/backend
chmod +x deploy/setup-pi.sh
./deploy/setup-pi.sh
```

The script will ask you:
1. **Keep Supabase DB or use local?** → Choose: Keep Supabase (easier)
2. **Enter Supabase password** → Get from your team/Supabase dashboard
3. **Create superuser?** → Yes (for Django admin)

**That's it! ✨** Your backend will be running at: http://192.168.31.163

---

## What You Need

Before starting:
- [ ] Raspberry Pi with Raspberry Pi OS installed
- [ ] SSH access: `ssh zax@192.168.31.163`
- [ ] Your Supabase database password
- [ ] Both devices on same network

---

## Update Frontend (Windows PC)

After backend is running, update your frontend:

**Create/update `frontend/.env.local`:**
```env
NEXT_PUBLIC_API_URL=http://192.168.31.163
NEXT_PUBLIC_WS_URL=ws://192.168.31.163
```

**Then restart frontend:**
```bash
cd frontend
npm run dev
```

---

## Test Everything

1. **Backend health:** http://192.168.31.163
2. **Django admin:** http://192.168.31.163/admin
3. **Frontend:** http://localhost:3000 (should connect to Pi backend)

---

## Troubleshooting

**Can't connect to Pi from Windows?**
```bash
# On Pi, check:
sudo systemctl status alumni-daphne
sudo journalctl -u alumni-daphne -f
```

**CORS errors in browser?**
- Check backend `.env` has `DJANGO_CORS_ALLOWED_ORIGINS=http://localhost:3000`
- Restart backend: `sudo systemctl restart alumni-daphne`

**Need help?**
- View full guide: `backend/deploy/README.md`
- View deployment details: `DEPLOYMENT.md`

---

## Common Commands

```bash
# SSH to Pi
ssh zax@192.168.31.163

# View logs
sudo journalctl -u alumni-daphne -f

# Restart backend
sudo systemctl restart alumni-daphne

# Update code
cd /home/zax/alumni-connect/backend
./deploy/update.sh
```

---

## What Gets Installed

The setup script automatically installs:
- ✅ Python 3 & pip
- ✅ PostgreSQL (optional, if not using Supabase)
- ✅ Nginx (web server)
- ✅ Redis (for WebSockets)
- ✅ All Python packages
- ✅ Systemd service (auto-start on boot)

---

Your backend will be:
- **Accessible:** http://192.168.31.163
- **Auto-starting** on Pi reboot
- **Running** as a systemd service
- **Proxied** through Nginx
- **Ready** for WebSocket connections

**Happy deploying! 🚀**
