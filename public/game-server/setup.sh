#!/usr/bin/env bash
# DTT Space Galaxy referee server: sets up a fresh Ubuntu machine (DigitalOcean droplet), and is safe to run again.
#
#   curl -fsSL https://dropthatthing.com/game-server/setup.sh | bash
#
# What it does: installs Node and the Caddy web server, downloads the referee program from the DTT site, runs it as its own
# locked-down user that restarts by itself, puts HTTPS in front of it at the game address, opens only web and SSH ports, and
# checks the DTT site for a newer referee every half hour. It stores no accounts, passwords or keys.
set -euo pipefail

DOMAIN="${1:-${DOMAIN:-game.dropthatthing.com}}"
SOURCE="${SOURCE:-https://dropthatthing.com/game-server}"
[ "$(id -u)" = 0 ] || { echo "Please run this as root (the droplet's own console already is)."; exit 1; }
case "$DOMAIN" in *[!a-z0-9.-]*|"") echo "That game address does not look right: $DOMAIN"; exit 1;; esac

export DEBIAN_FRONTEND=noninteractive
echo "==> Installing what the referee needs"
apt-get update -y -q
apt-get install -y -q curl ca-certificates gnupg ufw debian-keyring debian-archive-keyring apt-transport-https
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -q nodejs
fi
if ! command -v caddy >/dev/null 2>&1; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y -q
  apt-get install -y -q caddy
fi

echo "==> Installing the referee"
id dttgame >/dev/null 2>&1 || useradd --system --home /opt/dtt-referee --shell /usr/sbin/nologin dttgame
mkdir -p /opt/dtt-referee
cat > /usr/local/bin/dtt-referee-update <<UPDATE
#!/usr/bin/env bash
# Fetches the referee from the DTT site; installs and restarts it only when it is a real, changed program.
set -euo pipefail
new=\$(mktemp); trap 'rm -f "\$new"' EXIT
curl -fsSL "$SOURCE/referee.mjs" -o "\$new"
grep -q "DTT Space Galaxy referee" "\$new" || { echo "The download is not the referee program; keeping the one installed."; exit 1; }
node --check "\$new"
if cmp -s "\$new" /opt/dtt-referee/referee.mjs 2>/dev/null; then exit 0; fi
install -o root -g root -m 0644 "\$new" /opt/dtt-referee/referee.mjs
systemctl restart dtt-referee 2>/dev/null || true
echo "Referee updated."
UPDATE
chmod 0755 /usr/local/bin/dtt-referee-update

cat > /etc/systemd/system/dtt-referee.service <<UNIT
[Unit]
Description=DTT Space Galaxy referee
After=network-online.target
Wants=network-online.target

[Service]
User=dttgame
Environment=PORT=8787
Environment=HOST=127.0.0.1
Environment=ORIGINS=${ORIGINS:-}
ExecStart=/usr/bin/env node /opt/dtt-referee/referee.mjs
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
MemoryMax=400M

[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/dtt-referee-update.service <<UNIT
[Unit]
Description=Check the DTT site for a newer referee

[Service]
Type=oneshot
ExecStart=/usr/local/bin/dtt-referee-update
UNIT
cat > /etc/systemd/system/dtt-referee-update.timer <<UNIT
[Unit]
Description=Check the DTT site for a newer referee every half hour

[Timer]
OnBootSec=2min
OnUnitActiveSec=30min
RandomizedDelaySec=120

[Install]
WantedBy=timers.target
UNIT
/usr/local/bin/dtt-referee-update
systemctl daemon-reload
systemctl enable --now dtt-referee.service dtt-referee-update.timer
systemctl restart dtt-referee.service

echo "==> Putting HTTPS in front of it at $DOMAIN"
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
	reverse_proxy 127.0.0.1:8787
}
CADDY
systemctl enable caddy >/dev/null 2>&1 || true
systemctl reload caddy 2>/dev/null || systemctl restart caddy

echo "==> Closing every door except web and SSH"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

sleep 2
echo
if curl -fsS http://127.0.0.1:8787/health; then
  echo
  echo "The referee is running on this machine."
  echo "Once the game address points here, this page should say ok:  https://$DOMAIN/health"
else
  echo "The referee did not answer. See why with:  journalctl -u dtt-referee -n 50"
  exit 1
fi
