# Running শিকড় in production

The monitoring and quota runbook for the owner (P8-10, OPS-02/03). Deploys, logs and rollbacks are in [DEPLOYMENT.md](DEPLOYMENT.md); the free-tier limits and the upgrade triggers are decided in [DESIGN §28](DESIGN.md#28-cost--quota-analysis).

## 1. What is watched, and by whom

| What | How it is watched | Who is told |
| --- | --- | --- |
| The site is up | An outside uptime monitor calls `/api/health` every 5 minutes (§2) | The owner, by email or push, from the monitor |
| A new version starts correctly | `deploy.sh` waits for Docker's health check and rolls back if it fails | The Deploy run in GitHub Actions fails and GitHub emails the owner |
| Server errors | The app logs them to the container's output, without personal data (§3) | Read during the weekly check, or when something is reported |
| Errors in visitors' browsers | Not collected yet (§3) | Visitors' reports |
| Firestore reads, writes and storage | Firebase console usage pages (§4) | The weekly check |
| Cloudinary credits | Cloudinary dashboard (§4) | The weekly check |
| The server's disk, memory and certificates | Logs rotate, old images are pruned and Caddy renews certificates on its own; checked monthly (§5) | The monthly check |

There is no analytics: the app records no page views or visitor behaviour (SRS privacy goals). Adding self-hosted, cookieless analytics later is the owner's decision.

## 2. Uptime monitor

`GET /api/health` answers `{"status":"ok","version":"<commit>"}` without touching Firebase or any user data, so it is safe to call from anywhere.

Set up any free uptime service (UptimeRobot, Better Stack, Freshping or similar):

1. Create an **HTTP(S)** monitor for `https://your-domain.com/api/health`, every 5 minutes.
2. Add a keyword check for `"status":"ok"`, so an error page from Caddy counts as down.
3. Send alerts to your email (and the service's phone app if it has one).
4. Optionally add a second monitor for `https://your-domain.com/bn` to catch problems with the pages themselves.

The monitor only ever sees the health address. No account on that service is needed by the app, and nothing about visitors is shared with it.

**When it alerts:**

1. Open the health address yourself. If it works, the outage was short (a deploy restarts the app for a few seconds).
2. If not, connect to the server and run `cd /opt/shikor && docker compose ps`. A `web` container that is `unhealthy` or restarting: read `docker compose logs --tail 200 web`, then `docker compose restart web`. If the last deploy caused it, roll back (DEPLOYMENT §4).
3. If Caddy is down or certificates fail, read `docker compose logs --tail 200 caddy`.
4. If the server itself doesn't answer, restart it from the VPS provider's control panel; the containers start again on their own.

## 3. Errors

**On the server.** Route Handlers and server rendering log errors with the app's `logger` (`src/lib/logger.ts`): an event name and an error code, never names, emails, phone numbers, addresses or tree contents. Docker keeps the last 50 MB of each container's output (5 files of 10 MB). To look through it:

```bash
cd /opt/shikor
docker compose logs --since 24h web | grep 'শিকড়'         # the app's own warnings and errors
docker compose logs --since 24h web | grep -c 'শিকড়'      # how many
docker compose logs --since 24h caddy | grep '"status":5'  # failed requests seen by Caddy
```

A few `media.*` warnings (a photo that could not be deleted at Cloudinary, for example) are expected and retried. Repeated errors from one event after a deploy point to that change: roll back and report it.

**In visitors' browsers.** Errors in the browser show the friendly error page and are logged to that browser's console only; nothing is sent anywhere. SRS OPS-02 asks for error reports from browsers as well. That needs either a hosted service (Sentry, with personal data scrubbed before sending) or a small reporting endpoint on our own server. Both change what leaves the visitor's device, so the owner decides before either is added; until then problems are found through user reports and the end-to-end tests.

## 4. Quotas: weekly check (5 minutes)

Do this every Monday, and after any launch or press mention. Write the numbers in a simple table to see trends.

### Firestore (Spark plan)

Firebase console → **Firestore Database** → **Usage**. Look at the last 7 days:

| Quota | Daily limit | Alert level (70%) | What uses it |
| --- | --- | --- | --- |
| Reads | 50,000 | 35,000 | Opening a tree costs about one read per person and per relationship (a 150-person tree ≈ 350 reads); repeat visits read from the offline cache |
| Writes | 20,000 | 14,000 | 1–3 per edit |
| Deletes | 20,000 | 14,000 | Deleting people, trees and accounts |
| Stored data | 1 GiB | 700 MiB | All trees |

The Spark plan cannot send usage alerts, which is why this check is manual. When a quota is exceeded, Firestore refuses requests until the daily reset (midnight Pacific time): visitors can keep editing offline and their changes upload after the reset.

**If reads stay above 70% on 3 or more days** (DESIGN §28.3): switch to the Blaze plan (the free quotas still apply), then set a budget alert in Google Cloud → Billing → Budgets & alerts at a small amount (for example USD 5) with emails at 50%, 90% and 100%. On Blaze, also check that no single tree or account is responsible (Firestore → Usage → Key Visualizer, or the request logs), in case of abuse; App Check (DEPLOYMENT Step 10) blocks most automated traffic.

### Firebase Authentication

Firebase console → **Authentication** → **Users**. The number of anonymous (guest) accounts grows with every new visitor and is not cleaned up until the guest clean-up job ships (v1.1, AUTH-14). Note the count; it costs nothing at this scale.

### Cloudinary (Free plan)

Cloudinary console → **Dashboard** (or Settings → Usage). Look at **credits used this month** out of 25:

- 1 credit = 1 GB stored, or 1 GB delivered, or 1,000 transformations, added together.
- Alert level: 17.5 credits (70%) before the month ends.
- Normal growth: storage creeps up month by month; transformations jump when many new photos are added.

**If credits stay above 70% for 2 months** (DESIGN §28.3): check which part is growing. Storage: nothing to do in the app (photos are compressed to about 500 KB before upload). Bandwidth: the browser caches photos, so look for unusual traffic. Transformations: the app uses a fixed small set of variants (`src/features/media/cloudinaryUrl.ts`), so a jump means many new photos. Then reduce variants, raise compression or upgrade the plan; any change to the variant set is an owner decision.

## 5. Server: monthly check (10 minutes)

```bash
df -h /                       # disk: keep at least 20% free
free -h                       # memory
docker stats --no-stream      # CPU and memory of each container
docker system df              # space used by images; deploys remove images older than 7 days
```

- **Disk:** container logs are capped (§3) and old images are pruned after each successful deploy. If space is still short, `docker image prune -af` removes every image not in use.
- **Memory or CPU above 70% most of the time:** see DESIGN §28.3 (a larger VPS plan).
- **Certificates:** Caddy renews them about 30 days before they expire. `curl -vI https://your-domain.com 2>&1 | grep 'expire date'` shows the current one.
- **Operating system:** security updates install automatically (`setup-server.sh`). Reboot after kernel updates: `sudo reboot`. The site is back within a minute.
- **Secrets:** confirm a copy of `/opt/shikor/.env` is still in your password manager.

## 6. After an incident

Write down in a few lines what happened, when, how it was noticed, how it was fixed and what would catch it earlier next time. If it was a bug, add a test for it with the fix.
