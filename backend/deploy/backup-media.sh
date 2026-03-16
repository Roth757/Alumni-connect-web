#!/bin/bash
set -euo pipefail

# Create a timestamped archive backup of Django MEDIA_ROOT.
# Defaults are for the Raspberry Pi deployment layout.

PROJECT_BACKEND_DIR="${PROJECT_BACKEND_DIR:-/home/zax/alumni-connect/backend}"
MEDIA_DIR="${MEDIA_DIR:-$PROJECT_BACKEND_DIR/media}"
BACKUP_DIR="${BACKUP_DIR:-/home/zax/alumni-connect/backups/media}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
ARCHIVE_PATH="$BACKUP_DIR/media_$TIMESTAMP.tar.gz"

if [ ! -d "$MEDIA_DIR" ]; then
  echo "Media directory not found: $MEDIA_DIR" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
tar -czf "$ARCHIVE_PATH" -C "$MEDIA_DIR" .

echo "Created media backup: $ARCHIVE_PATH"
echo "Archive size: $(du -h "$ARCHIVE_PATH" | awk '{print $1}')"
