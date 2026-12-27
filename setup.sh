#!/bin/sh
# Makes the settings file and folders, then starts the app.
# Safe to run again: it never changes a .env that's already there.
#   ./setup.sh                          asks for the address
#   ./setup.sh http://192.168.1.20:3000
set -eu
cd "$(dirname "$0")"

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker isn't installed. Get it from https://docs.docker.com/get-started/get-docker/" >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Can't reach Docker. Check that it's running and that you're allowed to use it (you may need sudo)." >&2
  exit 1
fi

if [ -f .env ]; then
  echo "Keeping the settings in .env."
else
  # A new password can't open an old database.
  if [ -d postgres ]; then
    echo "There's a database here but no .env. Put your old .env back, then run this again." >&2
    exit 1
  fi
  address=${1:-}
  if [ -z "$address" ]; then
    ip=$(hostname -I 2>/dev/null | cut -d' ' -f1 || true)
    [ -n "$ip" ] || ip=$(ipconfig getifaddr en0 2>/dev/null || true)
    suggested="http://${ip:-localhost}:3000"
    printf 'What address will you open the app at? Press Enter for %s: ' "$suggested"
    read -r address || true
    address=${address:-$suggested}
  fi
  address=${address%/}
  case $address in
    http://*) proxies=0 ;;
    https://*) proxies=1 ;;
    *) echo "The address must start with http:// or https://" >&2; exit 1 ;;
  esac
  random() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }
  umask 077
  cat > .env <<SETTINGS
BETTER_AUTH_URL=$address
BETTER_AUTH_SECRET=$(random 32)
SLATE_DB_PASSWORD=$(random 24)
POSTGRES_PASSWORD=$(random 24)
TRUSTED_PROXIES=$proxies
SETTINGS
  echo "Made .env. Keep a copy somewhere safe."
fi

# The app runs as user 1001 and the backups as root, so each needs to own its folder.
mkdir -p data backups
docker run --rm -v "$PWD/data:/data" -v "$PWD/backups:/backups" postgres:17-alpine \
  sh -c 'chown 1001:1001 /data && chown 0:0 /backups'

docker compose up -d
echo "Slate & Chalk is running. Open $(sed -n 's/^BETTER_AUTH_URL=//p' .env) and make your account."
