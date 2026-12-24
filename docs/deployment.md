> For production, see the [EC2 HTTPS and CI/CD runbook](ec2.md). The instructions below are for development.

# Phase 1 development

Work from the repository root. Use Node 22.24 or a compatible Node 24/26 release and pnpm 10.32.1. Use one job at a time. Production instructions follow the local setup.

## Windows web

If pnpm is missing, bootstrap it for this checkout in PowerShell.

```powershell
npm.cmd install --prefix .tools --cache .tools/cache pnpm@10.32.1
$env:Path="$PWD\.tools\node_modules\.bin;$env:Path"
pnpm.cmd install --frozen-lockfile
if (!(Test-Path apps/web/.env)) { Copy-Item apps/web/.env.example apps/web/.env }
pnpm.cmd dev:web
```

Use http://localhost:5173. Only VITE_API_URL belongs in the web environment. In a separate authorized terminal, after starting the API, forward loopback and verify availability.

```powershell
ssh -N -o ExitOnForwardFailure=yes -L 5000:127.0.0.1:5000 hackathon
```

```powershell
curl.exe http://localhost:5000/api/health
curl.exe http://localhost:5000/api/ready
```

## Ubuntu API

Only after authorization and synchronization of this branch, inspect the checkout, available memory, swap and disk before installing. Leave ~/switch alone. Keep port 5000 private.

```bash
cd ~/hackathon
git status -sb
git remote -v
free -h
df -h .
node -v
pnpm -v
pnpm install --frozen-lockfile
umask 077
test -e apps/api/.env || cp apps/api/.env.example apps/api/.env
chmod 600 apps/api/.env
```

Set DATABASE_URL to the Neon development project's pooled PostgreSQL URL and DIRECT_DATABASE_URL to its direct URL with TLS. Use the Neon connection strings as issued. Set BETTER_AUTH_SECRET to a unique random secret. On a fresh template generate it in place once.

```bash
sed -i "s/^BETTER_AUTH_SECRET=$/BETTER_AUTH_SECRET=$(openssl rand -hex 32)/" apps/api/.env
```

For optional GitHub login set both GitHub client variables using an OAuth App with homepage http://localhost:5173 and callback http://localhost:5000/api/auth/callback/github. This grants no BatOps repository management authorization. Do not place secrets in browser variables, commits or logs.

The API reads apps/api/.env via Node. Prisma runs from packages/database and loads the same file via prisma.config.ts. Existing process variables take precedence. Check the direct target before applying committed migrations.

```bash
pnpm db:generate
pnpm db:migrate
pnpm lint
pnpm typecheck
pnpm test
VITE_API_URL=https://3.107.33.25 pnpm build
pnpm dev:api
```

For future schema changes use `pnpm db:dev --name change_name` only on a disposable development branch with shadow database permissions. Never accept a reset on shared data.

## Verification and recovery

Visit /dashboard in a private window. Expect /login. Create a test account, reload the dashboard, sign out and verify that /api/dashboard/overview returns 401. Sign back in, check the same account and repeat in an independent browser. When configured, check the GitHub callback too.

Stop each foreground process with Ctrl+C. Restart the API with `pnpm dev:api` or, after building, `pnpm --filter @batops/api start`. Reopen the tunnel and check both probes. A 503 from readiness indicates database connectivity trouble. Verify credentials and migration status before retrying. Restart the web process with `pnpm dev:web`. For the isolated Phase 4 worker, follow [startup and restart instructions](crash-recovery.md).

## Production on Amplify and EC2

Set the Amplify main branch build variable VITE_API_URL=https://3.107.33.25 and save before rebuilding. Use the origin only. Vite embeds it at build time. A restart or an EC2 environment edit alone cannot update existing browser assets. Never place secrets in VITE_ variables. The GitHub build also accepts a repository variable of the same name and defaults to this public endpoint. Keep amplify.jsonc and its SPA fallback unchanged.

On EC2, preserve existing secrets in /etc/batops/api.env and verify these nonsecret settings for the repository's PM2 service.

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=5000
BETTER_AUTH_URL=https://3.107.33.25
FRONTEND_URL=https://batops.amplify.app
```

Register https://3.107.33.25/api/auth/callback/github as the GitHub OAuth callback. The browser returns to https://3.107.33.25/dashboard after the API finishes OAuth. Keep the GitHub credentials on EC2. Use the production Nginx template below. No schema change or secret rotation is required.

### First-party account rollout

Production builds move /login, /signup and /dashboard to the configured HTTPS API origin before mounting auth. Remove the obsolete VITE_ACCOUNT_ON_API_HOST variable. Public pages remain on Amplify. Development keeps the two localhost ports.

1. Coordinate the release before merging. Pause Amplify auto-build during cutover. Back up the active site and previous application release. Stage the reviewed web dist from the same VITE_API_URL build at /srv/batops/current/public via the release package. On an API-only installation, provision the static root first or point the template at a separate readable, versioned copy of apps/web/dist for bootstrap. The release health check already requires /dashboard to serve the packaged index.
2. Render deploy/nginx-https.conf with PUBLIC_IP replaced by 3.107.33.25. Replace the active TLS block, preserving the working certificate paths and HTTP ACME renewal configuration. Keep log_format at http scope. Ensure only one default TLS listener. Keep /api/ upstream on loopback with the original path, Host and X-Forwarded-Host set to the validated host, X-Forwarded-Proto https and client forwarding headers overwritten. Run sudo nginx -t before sudo systemctl reload nginx.
3. Before releasing Amplify, verify /login, /signup and /dashboard on EC2 return 200 text/html with working assets. Release the API with the settings above, verify readiness and complete a direct account login on EC2. Then release Amplify and resume auto-build. Refresh old tabs. If rollout fails, restore the previous compatible web and API builds together before reverting the site configuration.

An Amplify /api rewrite would require verified forwarding of POST bodies, Origin, cookies, Set-Cookie, query parameters and redirects, uncached private responses and streaming support. The current SPA fallback provides none of those guarantees. This rollout uses the existing Nginx proxy and keeps the registered callback stable. Do not set a shared cookie Domain across the IP and Amplify.

After review and merge, the existing GitHub workflow packages the API and web assets. Check BATOPS_DEPLOY_ENABLED before merging because true enables the production job on main. For the configured GitHub OIDC/SSM deployment, if a manual release is needed instead of an automatic main run, run the following from an authenticated checkout. Verify main contains the reviewed revision. The workflow requires BATOPS_DEPLOY_ENABLED=true and the existing environment approvals. Do not run a duplicate release.

```bash
gh workflow run batops.yml --ref main
gh run list --workflow batops.yml --branch main --limit 3
```

The release restarts batops.service. For environment-only changes to an already updated EC2 installation, use these commands on that host.

```bash
sudoedit /etc/batops/api.env
sudo systemctl restart batops.service
sudo systemctl is-active batops.service
sudo nginx -t
```

For Amplify, use the existing main auto-build or trigger a rebuild after saving variables. Set AWS_REGION to the Amplify region. This command assumes a unique app named batops.

```bash
APP_ID=$(aws amplify list-apps --region "${AWS_REGION:?}" --query "apps[?name=='batops'].appId | [0]" --output text)
test -n "$APP_ID" && test "$APP_ID" != None && aws amplify start-job --region "$AWS_REGION" --app-id "$APP_ID" --branch-name main --job-type RELEASE
```

Verify TLS without bypassing certificate checks. Expect JSON health and readiness responses, a 204 preflight with the exact frontend origin and credentials allowed, and a JSON 401 for the anonymous dashboard.

```bash
api=https://3.107.33.25/api
origin=https://batops.amplify.app
curl -i "$api/health"
curl -i "$api/ready"
curl -i -X OPTIONS "$api/auth/sign-in/email" -H "Origin: $origin" -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type'
curl -i "$api/dashboard/overview" -H "Origin: $origin"
```

In browser network tools verify exactly one POST /api/auth/sign-in/social, then a same-tab GitHub navigation and a GET /api/auth/callback/github. Check the host-only state cookie on the POST and callback, then the session cookie on the successful 302 and /api/dashboard/overview. Both cookies should have Path=/, Secure, HttpOnly and SameSite=Lax. Check /api/auth/get-session returns a user on the account origin. Cancellation should return to /login with a retry message. Never export raw cookies, callback queries or authorization headers. Test with Android Chrome, desktop Chrome and Safari including rapid taps, browser Back and a slow network.

With third-party cookies blocked, open /login on Amplify and check the address changes to the configured API host before entering credentials. Test email and GitHub login, reload /dashboard and check overview returns JSON 200. Reopen /login from Amplify and verify the dashboard opens without another prompt. Inspect the activity stream for text/event-stream, then sign out and verify dashboard access requires authentication.

For the opt-in health review worker see [Phase 5 setup](agent-integration.md). Leave the default fixture mode in place unless an operator has configured and verified a dedicated demo repository. No production services are changed by these instructions.
