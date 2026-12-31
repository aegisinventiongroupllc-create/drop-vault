#!/usr/bin/env bash
# DTT Space Galaxy referee server: sets up a fresh Ubuntu machine (DigitalOcean droplet), and is safe to run again.
#
# Do not pipe this file into a shell. Download it, verify setup.sh.sha256, read it, and only then run it.
# Full instructions: https://dropthatthing.com/game-server/INSTALL.md
#
# What it does: installs Node and the Caddy web server from signed package repositories, downloads the referee program
# and its SHA-256 checksum from the DTT site, runs it as its own locked-down user, puts HTTPS in front of it at the
# game address, opens only web and SSH ports, and checks for a verified referee update every half hour.
# It stores no accounts, passwords or keys.
set -Eeuo pipefail

DOMAIN="${1:-${DOMAIN:-game.dropthatthing.com}}"
[ "$(id -u)" = 0 ] || { echo "Please run this as root (the droplet's own console already is)."; exit 1; }
if [[ ! "$DOMAIN" =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$ ]]; then
  echo "That game address does not look right: $DOMAIN"
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
echo "==> Installing what the referee needs"
apt-get update -y -q
apt-get install -y -q curl ca-certificates gnupg ufw debian-keyring debian-archive-keyring apt-transport-https
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  # Use the signed apt repository instead of executing a downloaded shell script.
  install -d -m 0755 /etc/apt/keyrings
  curl --fail --show-error --location --proto '=https' --tlsv1.2 \
    https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | \
    gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" \
    > /etc/apt/sources.list.d/nodesource.list
  apt-get update -y -q
  apt-get install -y -q nodejs
fi
if ! command -v caddy >/dev/null 2>&1; then
  install -d -m 0755 /usr/share/keyrings
  curl --fail --show-error --location --proto '=https' --tlsv1.2 \
    https://dl.cloudsmith.io/public/caddy/stable/gpg.key | \
    gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl --fail --show-error --location --proto '=https' --tlsv1.2 \
    https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y -q
  apt-get install -y -q caddy
fi

echo "==> Installing the referee"
getent group dttgame >/dev/null 2>&1 || groupadd --system dttgame
id dttgame >/dev/null 2>&1 || useradd --system --gid dttgame --home /opt/dtt-referee --shell /usr/sbin/nologin dttgame
install -d -o root -g root -m 0755 /opt/dtt-referee
cat > /usr/local/bin/dtt-referee-update <<'UPDATE'
#!/usr/bin/env bash
# Fetches the referee and its checksum; installs and restarts it only after both verify and the syntax check passes.
set -Eeuo pipefail
SOURCE="https://dropthatthing.com/game-server"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
curl --fail --show-error --location --proto '=https' --tlsv1.2 --connect-timeout 10 --max-time 60 \
  "$SOURCE/referee.mjs" -o "$work/referee.mjs"
curl --fail --show-error --location --proto '=https' --tlsv1.2 --connect-timeout 10 --max-time 60 \
  "$SOURCE/referee.mjs.sha256" -o "$work/referee.mjs.sha256"
(
  cd "$work"
  sha256sum -c referee.mjs.sha256
)
grep -q "DTT Space Galaxy referee" "$work/referee.mjs" || { echo "The download is not the referee program; keeping the one installed."; exit 1; }
node --check "$work/referee.mjs"
if cmp -s "$work/referee.mjs" /opt/dtt-referee/referee.mjs 2>/dev/null; then exit 0; fi
install -o root -g root -m 0644 "$work/referee.mjs" /opt/dtt-referee/referee.mjs
systemctl try-restart dtt-referee.service
echo "Referee updated."
UPDATE
chmod 0755 /usr/local/bin/dtt-referee-update

cat > /etc/systemd/system/dtt-referee.service <<'UNIT'
[Unit]
Description=DTT Space Galaxy referee
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=dttgame
Group=dttgame
WorkingDirectory=/opt/dtt-referee
Environment=NODE_ENV=production
Environment=PORT=8787
Environment=HOST=127.0.0.1
Environment=ORIGINS=
ExecStart=/usr/bin/node /opt/dtt-referee/referee.mjs
Restart=on-failure
RestartSec=2
TimeoutStopSec=15
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectKernelLogs=true
ProtectControlGroups=true
ProtectHostname=true
ProtectClock=true
RestrictSUIDSGID=true
RestrictNamespaces=true
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
LockPersonality=true
SystemCallArchitectures=native
CapabilityBoundingSet=
AmbientCapabilities=
UMask=0077
TasksMax=64
LimitNOFILE=4096
MemoryMax=400M

[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/dtt-referee-update.service <<'UNIT'
[Unit]
Description=Check the DTT site for a newer referee

[Service]
Type=oneshot
ExecStart=/usr/local/bin/dtt-referee-update
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
UNIT
cat > /etc/systemd/system/dtt-referee-update.timer <<'UNIT'
[Unit]
Description=Check the DTT site for a newer referee every half hour

[Timer]
OnBootSec=2min
OnUnitActiveSec=30min
RandomizedDelaySec=120
Persistent=true

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
/usr/local/bin/dtt-referee-update
systemctl enable --now dtt-referee.service dtt-referee-update.timer

echo "==> Putting HTTPS in front of it at $DOMAIN"
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
	encode zstd gzip
	header {
		-Server
		X-Content-Type-Options "nosniff"
		Referrer-Policy "no-referrer"
		Strict-Transport-Security "max-age=31536000"
	}
	reverse_proxy 127.0.0.1:8787 {
		header_up X-Forwarded-For {remote_host}
	}
}
CADDY
chmod 0644 /etc/caddy/Caddyfile
systemctl enable caddy >/dev/null 2>&1 || true
systemctl reload caddy 2>/dev/null || systemctl restart caddy

echo "==> Closing every door except web and SSH"
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw limit OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

sleep 2
echo
if curl --fail --show-error --silent --max-time 5 http://127.0.0.1:8787/health; then
  echo
  echo "The referee is running on this machine."
  echo "Once the game address points here, this page should say ok:  https://$DOMAIN/health"
else
  echo "The referee did not answer. See why with:  journalctl -u dtt-referee -n 50"
  exit 1
fi
