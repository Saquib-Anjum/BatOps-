#!/usr/bin/env bash
# Ubuntu x86_64 CI runner only. Package compiled code, not source or .env files.
set -euo pipefail
stage=$(mktemp -d)
archive=$(mktemp .batops-release.XXXXXXXX)
trap 'rm -rf -- "$stage"; rm -f -- "$archive"' EXIT
cp --parents package.json pnpm-lock.yaml pnpm-workspace.yaml apps/*/package.json packages/*/package.json "$stage"
# Restore the workspace layout so database imports resolve its own Prisma packages.
cp -r apps/api/dist/apps/api/src "$stage/apps/api/"
cp -r apps/api/dist/packages/database/src "$stage/packages/database/"
cp -r apps/api/dist/packages/shared/src "$stage/packages/shared/"
cp -r apps/web/dist "$stage/public"
(
  cd "$stage"
  pnpm --filter '@batops/api...' install --prod --ignore-scripts --frozen-lockfile
  [[ -s public/index.html ]]
  link=$(find public -type l -print -quit)
  [[ -z "$link" ]]
  chmod -R a+rX public
  env_file=$(find . -name .env -print -quit)
  [[ -z "$env_file" ]]
  # Disposable liveness check: no Neon access or credentials.
  PORT=15050 NODE_ENV=production FRONTEND_URL=https://192.0.2.1 \
    BETTER_AUTH_URL=https://192.0.2.1 BETTER_AUTH_SECRET="$(openssl rand -hex 32)" \
    DATABASE_URL=postgresql://127.0.0.1:1/unused node apps/api/src/server.js &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true' EXIT
  curl --retry 8 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:15050/api/health
)
tar -C "$stage" -czf "$archive" .
# A cancelled tar can leave a valid gzip stream containing only part of the tree.
tar -tzf "$archive" ./apps/api/src/server.js ./packages/database/src/index.js \
  ./packages/database/src/generated/client.js ./packages/shared/src/nextDaily.js ./public/index.html >/dev/null
mv -f -- "$archive" batops.tar.gz
