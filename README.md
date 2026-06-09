# Auto Job Applier

A mobile app that auto-applies to high-paying jobs in the **US / UK / Canada** on the
user's behalf. Sign up by phone OTP, upload a resume (parsed by AI), pick job titles,
browse premium listings, and tap **Apply** — a background worker fills the application
form on the target site and submits it. First **5 applications are free**, then a
subscription is required.

> ⚠️ **Feasibility & legal note.** Auto-applying "without fail to any website" is **not**
> technically or legally guaranteeable. CAPTCHAs, MFA, bot-detection, and Terms-of-Service
> prohibitions (e.g. LinkedIn, Indeed) make full automation impossible/forbidden on many
> sites. This project therefore (a) sources jobs from **official aggregator/ATS APIs**,
> not scraping prohibited boards, and (b) auto-applies to **structured ATS forms that
> permit it**, falling back to a `NEEDS_HUMAN` state (with a screenshot + resumable
> session) when a site can't be safely automated — so an application is never silently lost.

## Architecture

```
job-applier/
  apps/mobile/      Expo React Native app (phone OTP, onboarding, job list, apply, paywall)
  services/api/     Node + TypeScript (Fastify + Prisma + Postgres) REST API
  services/worker/  Python + Playwright + Claude auto-apply engine
  packages/shared/  Shared TypeScript contracts/types
  infra/            docker-compose for local Postgres + Redis
```

Data flow: `mobile → API (Firebase-authed REST) → Postgres`. An apply request inserts an
`ApplicationJob` row; the **Python worker polls** the queue
(`SELECT … FOR UPDATE SKIP LOCKED`) — a cross-language-safe queue needing no extra broker.
Redis caches job-search results and powers rate limiting.

## Quick start

```bash
# 1. Infra
docker compose -f infra/docker-compose.yml up -d        # Postgres + Redis

# 2. API
cd services/api
cp ../../.env.example .env                               # fill in keys (optional for mock mode)
npm install
npx prisma migrate dev --name init
npm run dev                                              # http://localhost:3000

# 3. Worker
cd ../../services/worker
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
python -m worker.main

# 4. Mobile
cd ../../apps/mobile
npm install
npx expo start
```

The API runs out of the box on **seeded mock job data** + a stub resume parser when no
API keys are present, so the whole flow is demoable without any external accounts.

## Environment

See [`.env.example`](./.env.example). Keys are optional in dev:

| Var | Used by | Purpose |
|-----|---------|---------|
| `DATABASE_URL` / `REDIS_URL` | api, worker | Postgres + Redis |
| `FIREBASE_*` | api | Verify phone-OTP ID tokens |
| `ANTHROPIC_API_KEY` | api, worker | Resume parsing + form-field mapping |
| `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` | api | Live job search (else mock data) |
| `CREDENTIAL_ENCRYPTION_KEY` | api | AES-256-GCM key for stored site creds |
| `REVENUECAT_WEBHOOK_SECRET` | api | Subscription webhooks |

## Verification

End-to-end test flow is documented in [`docs/VERIFICATION.md`](./docs/VERIFICATION.md).
