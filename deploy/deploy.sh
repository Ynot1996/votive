#!/usr/bin/env bash
# Build locally and ship to the server, then restart the app.
# The server's database (data/) and secrets (.env) are left in place.
#   deploy/deploy.sh ubuntu@1.2.3.4 ~/.ssh/oracle-votive.key
set -euo pipefail

HOST="${1:?usage: deploy.sh <user@host> <ssh-key>}"
KEY="${2:?usage: deploy.sh <user@host> <ssh-key>}"
APP_DIR=/opt/votive
cd "$(dirname "$0")/.."

npm run build
rsync -az --delete -e "ssh -i $KEY" \
  --exclude node_modules --exclude data --exclude .env --exclude .git --exclude .claude \
  ./ "$HOST:$APP_DIR/"
ssh -i "$KEY" "$HOST" "cd $APP_DIR && npm ci --omit=dev && sudo systemctl restart votive && sleep 2 && systemctl is-active votive"
