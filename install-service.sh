#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/root/wechat-activity-manager"
OLD_APP_DIR="/opt/wechat-activity-manager"
SERVICE_FILE="/etc/systemd/system/wechat-activity-manager.service"
SOURCE_DIR="$(cd "$(dirname "$0")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js not found. Installing Node.js..."
  if command -v apt >/dev/null 2>&1; then
    apt update
    apt install -y nodejs unzip sqlite3
  elif command -v yum >/dev/null 2>&1; then
    yum install -y nodejs unzip sqlite || yum install -y nodejs unzip sqlite3
  else
    echo "Please install Node.js first."
    exit 1
  fi
fi

if ! command -v sqlite3 >/dev/null 2>&1; then
  echo "sqlite3 not found. Trying to install sqlite..."
  if command -v apt >/dev/null 2>&1; then
    apt install -y sqlite3 || true
  elif command -v yum >/dev/null 2>&1; then
    yum install -y sqlite || yum install -y sqlite3 || true
  fi
fi

mkdir -p "$APP_DIR"
if [ "$SOURCE_DIR" != "$APP_DIR" ]; then
  cp -r "$SOURCE_DIR"/. "$APP_DIR"/
fi
chmod +x "$APP_DIR/start.sh"
chmod +x "$APP_DIR/restart.sh" 2>/dev/null || true

if [ ! -e "$APP_DIR/data/app.sqlite" ] && [ ! -e "$APP_DIR/data/state.json" ] && [ -d "$OLD_APP_DIR/data" ]; then
  echo "Migrating existing data from $OLD_APP_DIR/data"
  mkdir -p "$APP_DIR/data"
  cp -n "$OLD_APP_DIR"/data/* "$APP_DIR/data"/ 2>/dev/null || true
fi

cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=Wechat Activity Manager
After=network.target

[Service]
Type=simple
WorkingDirectory=$APP_DIR
Environment=ADMIN_PASSWORD=1234qwer!
ExecStart=/usr/bin/env bash $APP_DIR/start.sh
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable wechat-activity-manager
systemctl restart wechat-activity-manager

echo "Deployment finished."
echo "Open: http://$(hostname -I | awk '{print $1}')"
