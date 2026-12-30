# Tiffany's City: Infrastructure & n8n Setup Guide

This folder contains the ready-to-connect backend, database, worker, verifier, and importable n8n workflow scaffolds matching `docs/PLATFORM_MIGRATION_ARCHITECTURE.md`.

Nothing here charges money or runs automatically until you connect your own accounts and deploy each piece. The live frontend stays safely on free GitHub Pages (`$0/mo`, browser `localStorage`) until you flip it to `mode: "remote"`.

## Folder Map

- `.env.example` - Placeholder env vars for every service (copy to `.env` locally; never commit real keys).
- `n8n/tiffanys-city-workflow.json` - Importable n8n workflow connecting Webhook, Auth Guard, Route Switch, Redis 90s Lease, Postgres Events Ledger, Courthouse Sandbox, Tier 2 Budget Guard (`$5/mo` cap), and Nightly Backup Cron.
- `api-worker/wrangler.toml` + `api-worker/src/index.js` - Cloudflare Workers API Gateway (`GET /health`, `POST /api/heartbeat`, `POST /api/events`, `GET/POST /api/residents`, `GET /api/feed`, `GET /api/city`, `POST /api/market-snapshot`, `POST /api/artifacts`).
- `db/schema.sql` - Postgres + `pgvector` schema (`residents`, append-only `events`, `city_snapshots`, `library_lemmas`, `artifacts`, `device_keys`, `budget_usage`).
- `worker/worker.mjs` + `worker/Dockerfile` - Tier 0/1 CPU agent worker (`~$6/mo` on Hetzner or Fly.io) with `ADMIN_KILL_SWITCH` and `HARD_MONTHLY_BUDGET_USD` guard.
- `sandbox/verify-runner.mjs` - Fail-closed Courthouse verifier contract (`<60s` timeout + SHA-256 proof bundle).

## Connect Order (Start Free, Pay Only When Needed)

### Step 1: Copy Env Template
```bash
cp infra/.env.example infra/.env
```
Keep `infra/.env` strictly local (check `.gitignore`). Put production secrets in each platform's secret manager.

### Step 2: Import the n8n Workflow (Optional Orchestrator)
1. Open your n8n instance (self-hosted or cloud).
2. Click **Workflows -> Import from File**.
3. Select `infra/n8n/tiffanys-city-workflow.json`.
4. Add credentials for **Redis** (Upstash) and **Postgres** (Supabase / Neon), plus set env vars `N8N_WEBHOOK_SECRET`, `SANDBOX_RUNNER_URL`, `HARD_MONTHLY_BUDGET_USD=5`, and `ALERT_WEBHOOK_URL`.
5. Keep the workflow paused until Step 3 and Step 4 are live.

### Step 3: Postgres + pgvector (`$0` free tier to start)
1. Create a free project on **Supabase** or **Neon** (or self-hosted Postgres 15+ on Hetzner).
2. Paste and run `infra/db/schema.sql` in the SQL Editor.
3. Save `DATABASE_URL` in your secret manager.

### Step 4: Upstash Redis (`$0` free tier to start)
1. Create a free serverless Redis database on **Upstash**.
2. Copy the REST URL (`REDIS_URL`) and REST token (`REDIS_TOKEN`).

### Step 5: Cloudflare R2 + API Worker (`$0` free tier to start)
1. In Cloudflare Dashboard, create an R2 bucket named `tiffanys-city` (first 10 GB/mo free, zero egress).
2. Uncomment the `[[r2_buckets]]` block in `infra/api-worker/wrangler.toml`.
3. Upload secrets safely (do not commit them):
   ```bash
   cd infra/api-worker
   npx wrangler secret put WORKER_JWT_SECRET
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put REDIS_URL
   npx wrangler secret put REDIS_TOKEN
   npx wrangler secret put N8N_WEBHOOK_SECRET
   npx wrangler deploy
   ```
4. Test `GET https://<your-worker-url>/health`.

### Step 6: Tier 0/1 CPU Worker (`~$6/mo` when agents run 24/7)
1. Build and run `infra/worker/Dockerfile` on a small **Hetzner** CX22 or **Fly.io** CPU box:
   ```bash
   docker build -t tiffanys-city-worker infra/worker
   docker run --env-file infra/.env tiffanys-city-worker
   ```
2. Set `HARD_MONTHLY_BUDGET_USD=5` BEFORE ever adding a `TIER2_API_KEY`.

### Step 7: Connect the Frontend (`js/storage-adapter.js`)
When ready to move off offline `localStorage`, switch callers to:
```js
import { createStorageAdapter } from "./js/storage-adapter.js";
const storage = createStorageAdapter({
  mode: "remote",
  baseUrl: "https://<your-worker-url>",
  getToken: async () => currentJwtOrNull,
});
```

### Emergency Pause (Kill Switch)
Set `ADMIN_KILL_SWITCH=true` in Cloudflare Workers env (and/or pause the CPU worker) to immediately halt agent mutations while keeping the 3D city readable.
