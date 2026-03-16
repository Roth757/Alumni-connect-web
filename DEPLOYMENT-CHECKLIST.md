# ✅ Deployment Checklist

Use this checklist to deploy your Alumni Connect backend to Raspberry Pi.

## 📋 Pre-Deployment

- [ ] **Raspberry Pi is ready**
  - [ ] Raspberry Pi OS installed
  - [ ] Connected to network
  - [ ] SSH enabled
  - [ ] Can access via: `ssh zax@192.168.31.163`

- [ ] **Have required information**
  - [ ] Supabase database password (or decide to use local DB)
  - [ ] Both devices on same WiFi network
  - [ ] Can ping Pi from Windows: `ping 192.168.31.163`

- [ ] **Code is ready**
  - [ ] Latest changes committed (if using git)
  - [ ] Tested locally
  - [ ] No errors in current setup

---

## 🚀 Deployment Steps

### 1. Transfer Files to Pi

Choose one method:

**Method A: Using PowerShell Script (Easiest)**
```powershell
cd C:\Users\Zax\Documents\Alumni-connect-web
.\transfer-to-pi.ps1
```
- [ ] Files transferred successfully

**Method B: Using Git (Recommended for updates)**
```bash
# On Pi
ssh zax@192.168.31.163
cd /home/zax
git clone <your-repo-url> alumni-connect
```
- [ ] Repository cloned

**Method C: Manual SCP**
```powershell
scp -r C:\Users\Zax\Documents\Alumni-connect-web\backend zax@192.168.31.163:/home/zax/alumni-connect/
```
- [ ] Files copied

---

### 2. Run Setup Script on Pi

```bash
ssh zax@192.168.31.163
cd /home/zax/alumni-connect/backend
chmod +x deploy/setup-pi.sh
./deploy/setup-pi.sh
```

During setup, you'll be asked:

- [ ] **Database choice:** 
  - Choose 1 for Supabase (easier, your current setup)
  - Choose 2 for local PostgreSQL

- [ ] **Supabase password entered** (if using Supabase)

- [ ] **Superuser created**
  - Username: _____________
  - Email: _____________
  - Password: _____________ (save securely!)

- [ ] **Script completed** without errors

---

### 3. Verify Backend

- [ ] **Service is running**
  ```bash
  sudo systemctl status alumni-daphne
  ```
  Should show "active (running)"

- [ ] **Check logs** (no errors)
  ```bash
  sudo journalctl -u alumni-daphne -n 50
  ```

- [ ] **Test from Pi**
  ```bash
  curl http://localhost:8000
  ```

- [ ] **Test from Windows** (PowerShell)
  ```powershell
  Invoke-WebRequest http://192.168.31.163
  ```

- [ ] **Test admin panel:** http://192.168.31.163/admin
  - Can login with superuser
  - Interface loads correctly

---

### 4. Configure Frontend

- [ ] **Update API URL**
  
  Edit `frontend/.env.local`:
  ```env
  NEXT_PUBLIC_API_URL=http://192.168.31.163
  NEXT_PUBLIC_WS_URL=ws://192.168.31.163
  ```

- [ ] **Restart frontend**
  ```bash
  cd frontend
  npm run dev
  ```

- [ ] **Test frontend connection**
  - Open http://localhost:3000
  - Check browser console (no CORS errors)
  - Try logging in
  - Test API calls

---

### 5. Test Key Features

- [ ] **Authentication**
  - [ ] Login works
  - [ ] Signup works
  - [ ] Token refresh works

- [ ] **API Endpoints**
  - [ ] Can fetch data
  - [ ] Can create data
  - [ ] Can update data
  - [ ] Can delete data

- [ ] **WebSocket (Real-time Chat)**
  - [ ] Connection establishes
  - [ ] Messages send/receive
  - [ ] No disconnection issues

- [ ] **Media Uploads**
  - [ ] Can upload profile photos
  - [ ] Images display correctly
  - [ ] File size limits work
  - [ ] `python manage.py audit_media_references --path-prefix uploads/` shows no missing records

---

## 🔧 Troubleshooting

### If backend won't start:

```bash
# Check detailed logs
sudo journalctl -u alumni-daphne -xe

# Check if Python is activated
cd /home/zax/alumni-connect/backend
source myenv/bin/activate
python --version

# Test Daphne manually
daphne -b 0.0.0.0 -p 8000 config.asgi:application
```

- [ ] Issue identified
- [ ] Issue resolved

### If can't connect from Windows:

```bash
# Check firewall
sudo ufw status

# Check if port 8000 is listening
sudo netstat -tlnp | grep 8000

# Check Nginx
sudo nginx -t
sudo systemctl status nginx
```

- [ ] Issue identified
- [ ] Issue resolved

### If database errors:

```bash
# Check .env file
cat /home/zax/alumni-connect/backend/.env

# Test database connection
python manage.py check --database default

# Try migrations again
python manage.py migrate
```

- [ ] Issue identified
- [ ] Issue resolved

---

## 📊 Post-Deployment

- [ ] **Security**
  - [ ] Changed default SECRET_KEY
  - [ ] DEBUG=false in .env
  - [ ] Firewall enabled
  - [ ] .env has 600 permissions
  - [ ] Strong passwords used

- [ ] **Documentation**
  - [ ] Noted superuser credentials (securely)
  - [ ] Documented any custom changes
  - [ ] Team knows new backend URL

- [ ] **Monitoring**
  - [ ] Know how to check logs
  - [ ] Can restart service if needed
  - [ ] Temperature monitoring (if needed)

- [ ] **Backup Plan**
  - [ ] Know how to backup database
  - [ ] Media backup created with `./deploy/backup-media.sh`
  - [ ] Know restore command for media archive:
    `tar -xzf /home/zax/alumni-connect/backups/media/media_YYYYMMDD_HHMMSS.tar.gz -C /home/zax/alumni-connect/backend/media`
  - [ ] Know how to re-run media audit after restore:
    `python manage.py audit_media_references --path-prefix uploads/`
  - [ ] Can rollback if needed
  - [ ] Have recovery plan

---

## 🎉 Success Criteria

You're done when:

- ✅ Backend accessible at http://192.168.31.163
- ✅ Frontend connects to backend without errors
- ✅ Can login and use all features
- ✅ WebSocket connections work
- ✅ Media uploads work
- ✅ Service auto-starts on Pi reboot
- ✅ Logs show no errors

---

## 📞 Quick Commands Reference

```bash
# SSH to Pi
ssh zax@192.168.31.163

# View logs (live)
sudo journalctl -u alumni-daphne -f

# Restart backend
sudo systemctl restart alumni-daphne

# Stop backend
sudo systemctl stop alumni-daphne

# Start backend
sudo systemctl start alumni-daphne

# Check status
sudo systemctl status alumni-daphne

# Update code
cd /home/zax/alumni-connect/backend
./deploy/update.sh
```

---

## 🔄 For Future Updates

When you make code changes:

1. **From Windows:**
   ```powershell
   .\transfer-to-pi.ps1
   ```

2. **On Pi:**
   ```bash
   cd /home/zax/alumni-connect/backend
   ./deploy/update.sh
   ```

That's it! ✨

---

**Date Deployed:** _______________  
**Deployed By:** _______________  
**Backend URL:** http://192.168.31.163  
**Notes:** ______________________________________
