#!/bin/bash
# Quick update script for Alumni Connect Backend
# Run this when you make code changes

set -e

echo "🔄 Updating Alumni Connect Backend..."

cd /home/zax/alumni-connect

# Pull latest changes
echo "Pulling latest code..."
git pull

cd backend

# Activate virtual environment
source myenv/bin/activate

# Backup media before applying updates
echo "Creating media backup..."
./deploy/backup-media.sh

# Update dependencies if requirements changed
echo "Checking dependencies..."
pip install -r requirements-redis.txt --quiet

# Run migrations
echo "Running migrations..."
python manage.py migrate

# Collect static files
echo "Collecting static files..."
python manage.py collectstatic --noinput

# Restart service
echo "Restarting service..."
sudo systemctl restart alumni-daphne

# Check status
sleep 2
sudo systemctl status alumni-daphne --no-pager

echo "✅ Update complete!"
