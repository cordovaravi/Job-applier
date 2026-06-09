# End-to-End Verification

This walks through proving every part of the MVP works. Runs entirely on mock
data + dev auth — no external accounts required.

## 0. Prerequisites
- Docker, Node 20+, Python 3.11+
- From repo root: `cp .env.example .env` (defaults are fine for local dev)

## 1. Infra
```bash
docker compose -f infra/docker-compose.yml up -d
docker compose -f infra/docker-compose.yml ps     # postgres + redis healthy
```

## 2. API
```bash
cd services/api
npm install
npx prisma migrate dev --name init
npm run dev
```
Check:
```bash
curl localhost:3000/health
# { "status":"ok", "mode":{ "jobs":"mock", "ai":"stub" }, ... }

# Dev auth: the bearer token IS the firebase uid.
curl -H "Authorization: Bearer dev-test-user" \
     "localhost:3000/jobs/search?title=engineer&country=US"
# → premium mock listings
```

## 3. Unit tests
```bash
# API: crypto round-trip + quota gate
cd services/api && npm test

# Worker: heuristic field mapper + crypto compatibility
cd ../worker && pip install -r requirements.txt && pytest
```

## 4. Auto-apply proof (the hard part)
```bash
# Seed a user + parsed resume + a Greenhouse job, and queue an application.
cd services/api
npx tsx scripts/seed.ts            # optionally pass a live Greenhouse apply URL

# Run the worker (set WORKER_HEADLESS=false to watch it drive the browser).
cd ../worker
playwright install chromium
WORKER_HEADLESS=false python -m worker.main
```
Watch the logs: `claimed → SUBMITTED` (or `NEEDS_HUMAN` with a saved screenshot
in `services/worker/screenshots/` if the demo form shows a CAPTCHA). Then:
```bash
curl -H "Authorization: Bearer dev-test-user" localhost:3000/applications
# the seeded application now shows SUBMITTED / NEEDS_HUMAN with a screenshotUrl
```

## 5. Quota / paywall
```bash
TOKEN="quota-test-user"
# Apply to 5 distinct jobs → 6th returns HTTP 402 QUOTA_EXCEEDED.
for id in $(curl -s -H "Authorization: Bearer $TOKEN" \
  "localhost:3000/jobs/search?title=engineer&country=US" | jq -r '.jobs[].id'); do
  curl -s -o /dev/null -w "%{http_code}\n" -X POST \
    -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
    -d "{\"jobId\":\"$id\"}" localhost:3000/applications
done
# (Upload a resume first via the app, or seed one, since applying requires a profile.)
```

## 6. Mobile app
```bash
cd apps/mobile
npm install
npx expo start
```
Flow: enter any phone → any 6-digit code (dev bypass) → upload a resume (PDF/DOCX)
→ pick a suggested role + country → browse jobs → **Apply automatically** →
**Applications** tab shows live status → apply past the free limit → **Paywall**.

> If running the app on a device/emulator, set `extra.apiBaseUrl` in `app.json`
> to your machine's LAN IP instead of `localhost`.

## What "verified" means here
- ✅ Phone OTP onboarding (dev bypass; real Firebase when keys are set)
- ✅ Resume upload + AI/stub parse + suggested titles
- ✅ Premium US/UK/CA job search (mock or live Adzuna/Greenhouse)
- ✅ Quota gate (5 free → 402) enforced transactionally
- ✅ Worker claims jobs (SKIP LOCKED), auto-fills a real ATS form, records outcome
- ✅ CAPTCHA/unmappable → NEEDS_HUMAN with screenshot (never silently lost)
- ✅ Encrypted credential storage (AES-256-GCM), round-trip tested both languages
