# BatOps on EC2 without a domain

These are **operator steps, not a deployed environment**. The local development
instructions are in [deployment.md](deployment.md). Production serves the Vite
build and /api on the same HTTPS origin. No tunnel, Vite process, or public
port 5000 is required. Only the API runs under PM2; the worker is not ready.
Codex assisted with this deployment configuration; Tirion was not available locally.

## 1. Verify the target first

In the EC2 console check that an existing static [Elastic IP](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/elastic-ip-addresses-eip.html)
is associated with the intended instance. Auto-assigned addresses may change.
Public IPv4, storage and traffic may incur charges. Do not reassign another
application's address or change shared listeners. From an authorized Ubuntu
session in the reviewed checkout:

```bash
cd ~/hackathon
git status -sb
uname -m
free -h
df -h /srv /var
sudo ss -ltnp '( sport = :80 or sport = :443 or sport = :5000 )'
node -v
aws --version
```

Require x86_64 Ubuntu (matching CI), system-wide Node 22.24, AWS CLI v2,
current SSM Agent (3.3.2746.0+ for environment parameters), and room for the
archive, extracted release and rollback copy. If a port is occupied, identify
its owner first. Do not replace another site's TLS default, stop unrelated
services, or use this configuration on a conflicting host. IP clients may omit SNI.
Permit inbound TCP 80 and 443 in the security group and host firewall for the
public site. Keep 5000, 5173 and database ports closed. Allow outbound access
to Neon, SSM, S3 and Let's Encrypt. Do not change administrative access.

## 2. Install the host files once

Use a reviewed checkout, not an untrusted pull request. Commands below assume
a new installation; skip existing packages and users. Do not overwrite an
existing configuration. Install Node system-wide, not under a login home.
Use the Certbot snap (5.4+); the renewal unit expects /snap/bin/certbot.

```bash
sudo apt-get update
sudo apt-get install -y nginx curl snapd
sudo snap install --classic certbot
/snap/bin/certbot --version
sudo npm install --global --prefix /opt/batops-pm2 pm2@6
sudo useradd --system --user-group --home-dir /var/lib/batops --shell /usr/sbin/nologin batops
sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin batops-unpack
sudo install -d -m 755 /srv/batops/releases /var/lib/batops-acme /etc/batops
sudo install -m 755 deploy/release.sh /usr/local/sbin/batops-release
sudo install -m 644 deploy/ecosystem.config.cjs /etc/batops/
sudo install -m 644 deploy/batops.service deploy/batops-renew.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable batops.service
```

Set PUBLIC_IP to the actual static IPv4 address in this shell. Replace all
example values. The bucket must be private, in the same AWS region, with
public access blocked. The release configuration is root-owned shell syntax.

```bash
PUBLIC_IP=192.0.2.1  # replace before continuing
sudo install -m 600 /dev/null /etc/batops/release.conf
sudoedit /etc/batops/release.conf
```

```ini
PUBLIC_IP=192.0.2.1
AWS_REGION=your-region
BUCKET=your-private-bucket
```

On AWS only, create /etc/batops/api.env once with sudoedit, then set
owner root:batops and mode 0640. Never commit, upload or print it. Use:

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=5000
BETTER_AUTH_URL=https://192.0.2.1
FRONTEND_URL=https://192.0.2.1
DATABASE_URL=<Neon pooled TLS URL>
BETTER_AUTH_SECRET=<stable random secret of at least 32 characters>
```

Replace both origins with the same real IP, without trailing slashes. Leave
optional OAuth unset unless its callback is registered for this origin.
Keep the direct migration URL out of the runtime. Before an approved schema
change, verify the target database and compatibility with the prior release,
then run `pnpm db:generate` and `pnpm db:migrate` in the matching AWS
checkout with the direct URL configured there. CI does not migrate or roll back data.

## 3. HTTPS and renewal

Install HTTP first. Use the actual numeric IP, not a hostname or URL.

```bash
sed "s/PUBLIC_IP/$PUBLIC_IP/g" deploy/nginx-http.conf | sudo tee /etc/nginx/conf.d/batops-http.conf >/dev/null
sudo nginx -t && sudo systemctl reload nginx
args=(certonly --webroot -w /var/lib/batops-acme --preferred-profile shortlived --ip-address "$PUBLIC_IP" --cert-name batops-ip)
sudo /snap/bin/certbot "${args[@]}" --dry-run
# After staging succeeds, issue a trusted certificate with a saved reload hook:
sudo /snap/bin/certbot "${args[@]}" --deploy-hook '/usr/sbin/nginx -t && /usr/bin/systemctl reload nginx'
sed "s/PUBLIC_IP/$PUBLIC_IP/g" deploy/nginx-https.conf | sudo tee /etc/nginx/conf.d/batops-https.conf >/dev/null
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl enable --now batops-renew.timer
sudo /snap/bin/certbot renew --cert-name batops-ip --dry-run --run-deploy-hooks
systemctl list-timers batops-renew.timer
```

Keep port 80 reachable for ACME challenges. The [IP certificate](https://letsencrypt.org/2026/03/11/shorter-certs-certbot)
lasts about six days. The timer checks every six hours, not forced renewal.
The saved hook also covers an earlier renewal by the snap timer. Monitor
certificate expiry externally and check `journalctl -u batops-renew.service`.
The website is not ready until the first healthy release.

## 4. Connect GitHub Actions to AWS

1. Give the instance role Systems Manager managed-instance permissions and
   s3:GetObject only on the release bucket's batops/* prefix. Verify SSM shows
   the correct managed instance as Online. Use S3-managed encryption and set
   retention long enough to cover rollback.
2. As an AWS administrator create a Command document named BatOpsRelease from
   [ssm.yml](../deploy/ssm.yml) in that region. It accepts only a SHA-256 digest.
   Do not grant GitHub access to arbitrary shell documents.
3. Configure [GitHub OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)
   with audience sts.amazonaws.com and exact subject
   `repo:Saquib-Anjum/BatOps-:environment:production` (verify the repository
   slug). Grant the deployment role s3:PutObject on that prefix only,
   ssm:SendCommand on the BatOpsRelease document and the single target instance
   only, and ssm:GetCommandInvocation for status. No SSH or static AWS keys.
4. In GitHub create a **production** environment, restrict deployment branches
   to main and require a human reviewer. If review protection is unavailable,
   leave deployment disabled. Protect main and review workflow changes.
   Set environment variables BATOPS_ROLE_ARN, AWS_REGION, BATOPS_BUCKET and
   BATOPS_INSTANCE_ID, matching the host configuration.
5. Leave repository variable BATOPS_DEPLOY_ENABLED unset for CI only. PRs,
   saquib and main run verification. After the Linux checks pass and the
   above controls are verified, set the **repository** variable to `true`.
   A main push or manual Actions run on main can then request approval.
   The workflow transfers only the tested archive by S3 and SSM. Host files
   are not replaced by the workflow; update them separately after review.

## 5. Verify and recover

From outside AWS check https://YOUR_IP/, /dashboard, /api/health and /api/ready.
Expect valid TLS, the SPA on direct navigation and HTTP 200 for both probes.
Check sign-in, sign-out and activity streaming. Readiness checks connectivity,
not migrations. On EC2:

```bash
sudo systemctl status batops.service
sudo journalctl -u batops.service -n 50
readlink /srv/batops/current
sudo systemctl restart batops.service
# Maintenance only: sudo systemctl stop batops.service
# Resume: sudo systemctl start batops.service
```

A failed post-switch check restores the previous release if present and
restarts it. First release failure removes the active link. For manual recovery,
disable new deliveries and run `sudo /usr/local/sbin/batops-release PREVIOUS_DIGEST`
with the previously approved 64-character digest from SSM history, while its S3
archive exists. Never retry an uncertain SSM command before checking its status.
Monitor disk growth and remove only confirmed obsolete releases, retaining
the active and last known-good copies. No automatic database rollback.
