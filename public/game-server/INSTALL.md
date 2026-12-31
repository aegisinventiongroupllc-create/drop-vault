# DTT Space Galaxy referee server

Use a fresh Ubuntu droplet for the referee. It is a separate game server, not part of the DTT website or its member database.

## 1. Point the game name at the droplet

In the DNS provider for `dropthatthing.com`, create an **A** record named `game` pointing to the droplet's public IPv4 address. This makes `game.dropthatthing.com` the secure game address. Wait for DNS to resolve before checking HTTPS.

## 2. Download, verify and read the installer

Publish the current DTT site first so the installer, referee and checksum files are available. Then run these commands in the droplet's **Console**, as root. Do not pipe a download into Bash: it would execute the download before you have checked it.

```bash
install -d -m 700 /tmp/dtt-referee-setup
cd /tmp/dtt-referee-setup
curl --fail --show-error --location --proto '=https' --tlsv1.2 \
  https://dropthatthing.com/game-server/setup.sh -o setup.sh
curl --fail --show-error --location --proto '=https' --tlsv1.2 \
  https://dropthatthing.com/game-server/setup.sh.sha256 -o setup.sh.sha256
sha256sum -c setup.sh.sha256
less setup.sh
```

The checksum command must end with `setup.sh: OK`. Read the script and stop if it is not the DTT referee installer you expected. The checksum detects a corrupted or mismatched download; it does not replace reviewing the script or protecting the DTT domain.

## 3. Run the reviewed installer

```bash
bash /tmp/dtt-referee-setup/setup.sh
```

The script needs root only for installation. The referee itself runs as the unprivileged `dttgame` user, listens only on `127.0.0.1:8787`, and is exposed through Caddy at `https://game.dropthatthing.com`. The firewall denies incoming connections by default and allows only SSH, HTTP and HTTPS. Keep SSH key access working before changing any SSH settings or closing your only session.

## 4. Check that it is healthy

```bash
curl --fail --show-error https://game.dropthatthing.com/health
systemctl is-active dtt-referee caddy
ufw status verbose
```

The health response should contain `"ok":true`. If it does not, inspect `journalctl -u dtt-referee -n 50` and `journalctl -u caddy -n 50`.

## Updates and limits

The update timer checks every half hour. It downloads both `referee.mjs` and `referee.mjs.sha256`, verifies the checksum, checks the JavaScript syntax, and only then replaces the root-owned program and restarts the service. A failed check leaves the installed referee unchanged. To check manually, run `/usr/local/bin/dtt-referee-update` as root.

The referee has no accounts, passwords, database, chat or paid-access authority. Keep the droplet updated with Ubuntu security updates, and do not expose port `8787` publicly.
