import type { Country, Job } from "@job-applier/shared";
import { SUPPORTED_COUNTRIES } from "@job-applier/shared";
import { config } from "../config.js";
import { cacheGet, cacheSet } from "../lib/redis.js";
import { prisma } from "../lib/prisma.js";
import { adzunaProvider } from "./providers/adzuna.js";
import { greenhouseProvider } from "./providers/greenhouse.js";
import { mockProvider } from "./providers/mock.js";
import type { JobProvider } from "./providers/types.js";

// Live providers first; mock is the always-on fallback so search never returns
// empty in dev.
const PROVIDERS: JobProvider[] = [adzunaProvider, greenhouseProvider, mockProvider];

const CACHE_TTL = 60 * 30; // 30 min

/**
 * Search across enabled providers, restrict to US/UK/CA, keep only "premium"
 * (salary >= threshold, or salary-unknown ATS jobs we can auto-apply to),
 * de-dupe, and cache the upserted Job rows.
 */
export async function searchJobs(title: string, country: Country, limit = 20): Promise<Job[]> {
  if (!SUPPORTED_COUNTRIES.includes(country)) {
    throw Object.assign(new Error("Unsupported country"), { statusCode: 400 });
  }

  const cacheKey = `jobs:${country}:${title.toLowerCase()}:${limit}`;
  const cached = await cacheGet<Job[]>(cacheKey);
  if (cached) return cached;

  const active = PROVIDERS.filter((p) => p.enabled());
  // If any live provider is enabled, skip mock to avoid mixing fake data.
  const liveActive = active.filter((p) => p.name !== "mock");
  const chosen = liveActive.length > 0 ? liveActive : active;

  const results = await Promise.allSettled(
    chosen.map((p) => p.search({ title, country, limit }))
  );

  const jobs: Job[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") jobs.push(...r.value);
  }

  const premium = dedupe(jobs).filter(isPremium).slice(0, limit);
  await persist(premium);
  await cacheSet(cacheKey, premium, CACHE_TTL);
  return premium;
}

function isPremium(job: Job): boolean {
  const min = config.jobs.premiumMinSalaryUsd;
  // Salary-bearing jobs must clear the threshold. Structured ATS jobs without
  // listed salary still qualify (we can auto-apply and they skew senior).
  if (job.salaryMaxUsd !== undefined) return job.salaryMaxUsd >= min;
  if (job.salaryMinUsd !== undefined) return job.salaryMinUsd >= min;
  return job.applyKind === "greenhouse" || job.applyKind === "lever";
}

function dedupe(jobs: Job[]): Job[] {
  const seen = new Set<string>();
  const out: Job[] = [];
  for (const j of jobs) {
    const key = `${j.company}|${j.title}|${j.location}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(j);
  }
  return out;
}

// Upsert into the Job cache so applications can FK to a stable row id.
async function persist(jobs: Job[]): Promise<void> {
  await Promise.all(
    jobs.map(async (j) => {
      const [source, ...rest] = j.id.split(":");
      const externalId = rest.join(":");
      const row = await prisma.job.upsert({
        where: { source_externalId: { source, externalId } },
        update: {
          title: j.title,
          company: j.company,
          location: j.location,
          salaryMinUsd: j.salaryMinUsd,
          salaryMaxUsd: j.salaryMaxUsd,
          url: j.url,
          applyKind: j.applyKind,
          description: j.description,
        },
        create: {
          source,
          externalId,
          title: j.title,
          company: j.company,
          location: j.location,
          country: j.country,
          salaryMinUsd: j.salaryMinUsd,
          salaryMaxUsd: j.salaryMaxUsd,
          url: j.url,
          applyKind: j.applyKind,
          description: j.description,
        },
      });
      // Replace the provider id with the DB id so the client applies by row id.
      j.id = row.id;
    })
  );
}
