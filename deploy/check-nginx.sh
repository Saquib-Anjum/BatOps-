#!/usr/bin/env bash
# Parse the rendered config on the disposable CI runner. No public listener.
set -euo pipefail
if ! command -v nginx >/dev/null; then
  sudo apt-get update -qq
  sudo apt-get install -y -qq nginx
fi
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
openssl req -x509 -nodes -newkey rsa:2048 -days 1 -subj /CN=fixture \
  -keyout "$tmp/privkey.pem" -out "$tmp/fullchain.pem" 2>/dev/null
{
  echo "error_log stderr; pid $tmp/nginx.pid; events {} http { access_log off;"
  sed -e 's/PUBLIC_IP/192.0.2.1/g' -e "s|/etc/letsencrypt/live/batops-ip|$tmp|g" deploy/nginx-*.conf
  echo '}'
} > "$tmp/nginx.conf"
sudo nginx -t -c "$tmp/nginx.conf"
