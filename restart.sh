#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/root/wechat-activity-manager"
OLD_APP_DIR="/opt/wechat-activity-manager"
ZIP_FILE="${1:-/root/wechat-activity-manager-deploy.zip}"
SERVICE_NAME="wechat-activity-manager"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"

echo "==> Wechat activity manager restart helper"

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run as root."
  exit 1
fi

mkdir -p "$APP_DIR"

if [ -f "$ZIP_FILE" ]; then
  echo "==> Found package: $ZIP_FILE"
  echo "==> Deploying to $APP_DIR"
  unzip -o "$ZIP_FILE" -d "$APP_DIR" >/dev/null
else
  echo "==> No package found at $ZIP_FILE, restarting current app only."
fi

chmod +x "$APP_DIR"/*.sh 2>/dev/null || true

if [ ! -e "$APP_DIR/data/app.sqlite" ] && [ ! -e "$APP_DIR/data/state.json" ] && [ -d "$OLD_APP_DIR/data" ]; then
  echo "==> Migrating existing data from $OLD_APP_DIR/data"
  mkdir -p "$APP_DIR/data"
  cp -n "$OLD_APP_DIR"/data/* "$APP_DIR/data"/ 2>/dev/null || true
fi

echo "==> Writing systemd service to use $APP_DIR"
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

echo "==> Restarting service..."
systemctl daemon-reload
systemctl enable "$SERVICE_NAME" >/dev/null
systemctl restart "$SERVICE_NAME"

echo "==> Service status:"
systemctl --no-pager --lines=0 status "$SERVICE_NAME" || true

echo "==> Health check:"
curl -sS http://127.0.0.1/api/health
echo

echo "==> Done. Open: http://122.51.32.226"
