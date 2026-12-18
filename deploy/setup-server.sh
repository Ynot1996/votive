#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu server for Votive: Node, the Caddy web
# server (automatic HTTPS), a firewall opening, and a service that keeps the
# app running and restarts it on reboot.
#
# Run on the server as the default user (ubuntu), with the site's domain:
#   bash setup-server.sh votive.example.com
# With no domain of your own, use <public-ip-with-dashes>.sslip.io, e.g. 1-2-3-4.sslip.io.
set -euo pipefail

DOMAIN="${1:?usage: setup-server.sh <domain>}"
APP_DIR=/opt/votive

sudo apt-get update -y
sudo apt-get install -y curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https

# Node 26 (the app runs TypeScript directly and uses node:sqlite).
curl -fsSL https://deb.nodesource.com/setup_26.x | sudo -E bash -
sudo apt-get install -y nodejs

# Caddy, for HTTPS certificates and WebSocket proxying.
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
sudo apt-get update -y
sudo apt-get install -y caddy

# Oracle's Ubuntu images block everything but SSH in iptables, on top of the
# cloud firewall. Open the web ports just above the catch-all REJECT rule.
REJECT_AT=$(sudo iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" { print $1; exit }')
sudo iptables -I INPUT "${REJECT_AT:-1}" -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo iptables -I INPUT "${REJECT_AT:-1}" -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo netfilter-persistent save

sudo mkdir -p "$APP_DIR"
sudo chown "$USER" "$APP_DIR"

sudo tee /etc/caddy/Caddyfile >/dev/null <<CADDY
$DOMAIN {
	encode gzip
	reverse_proxy localhost:8787
}
CADDY
sudo systemctl reload caddy

sudo tee /etc/systemd/system/votive.service >/dev/null <<UNIT
[Unit]
Description=Votive
After=network.target

[Service]
User=$USER
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
Environment=PORT=8787
Environment=PUBLIC_URL=https://$DOMAIN
ExecStart=/usr/bin/node --env-file-if-exists=.env server/index.ts
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable votive

echo "Server ready. Now run deploy/deploy.sh from your computer."
