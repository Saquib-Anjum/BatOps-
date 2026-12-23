#!/usr/bin/env bash
# Root-owned SSM entrypoint. Never execute application code as root.
set -euo pipefail
umask 022
[[ $EUID == 0 && ${1:-} =~ ^[a-f0-9]{64}$ ]] || exit 2
digest=$1
source /etc/batops/release.conf
: "${BUCKET:?}" "${PUBLIC_IP:?}" "${AWS_REGION:?}"
exec 9>/run/lock/batops-release.lock
flock -n 9 || exit 3
cd /srv/batops
previous=$(readlink current || true)
release="releases/$digest"
archive=$(mktemp)
trap 'rm -f -- "$archive"' EXIT
aws s3 cp "s3://$BUCKET/batops/$digest.tar.gz" "$archive" --region "$AWS_REGION" --only-show-errors
echo "$digest  $archive" | sha256sum --check -
if [[ ! -d $release ]]; then
  staging=$(mktemp -d releases/incoming.XXXXXXXX)
  chown batops-unpack:batops-unpack "$staging"
  runuser -u batops-unpack -- tar --no-same-owner -xzf - -C "$staging" < "$archive"
  chown -hR root:root "$staging"
  [[ -s "$staging/public/index.html" ]]
  [[ -s "$staging/apps/api/src/server.js" ]]
  [[ -s "$staging/packages/database/src/index.js" ]]
  [[ -s "$staging/packages/database/src/generated/client.js" ]]
  chmod 755 "$staging"
  link=$(find "$staging/public" -type l -print -quit)
  [[ -z "$link" ]]
  mv -T "$staging" "$release"
fi
activate() {
  ln -sfn "$1" current.next
  mv -Tf current.next current
}
healthy() {
  local base="https://$PUBLIC_IP"
  local opts=(-fsS --max-time 4 --noproxy '*' --connect-to "$PUBLIC_IP:443:127.0.0.1:443")
  curl "${opts[@]}" "$base/api/health" | grep -q '"status":"ok"' &&
    curl "${opts[@]}" "$base/api/ready" | grep -q '"status":"ready"' &&
    curl "${opts[@]}" "$base/dashboard" | cmp -s - current/public/index.html
}
restart_and_check() {
  systemctl restart batops.service || return 1
  for i in {1..10}; do
    sleep 2
    if systemctl is-active --quiet batops.service && healthy; then return 0; fi
  done
  return 1
}
activate "$release"
if ! restart_and_check; then
  echo "Release failed; restoring prior selection" >&2
  if [[ -n $previous ]]; then
    activate "$previous"
    restart_and_check || echo "Rollback health failed; inspect journal" >&2
  else
    systemctl stop batops.service
    unlink current
  fi
  exit 1
fi
echo "Healthy: $release; previous: ${previous:-none}"
