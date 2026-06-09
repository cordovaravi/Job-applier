import type { Country, Job } from "@job-applier/shared";
import { config } from "../../config.js";
import { toUsd } from "../salary.js";
import type { JobProvider, SearchParams } from "./types.js";

// Adzuna aggregates listings across many boards and exposes salary data.
// Country code maps to Adzuna's per-country endpoints.
const ADZUNA_COUNTRY: Record<Country, string> = { US: "us", GB: "gb", CA: "ca" };
const ADZUNA_CURRENCY: Record<Country, string> = { US: "USD", GB: "GBP", CA: "CAD" };

export const adzunaProvider: JobProvider = {
  name: "adzuna",
  enabled: () => Boolean(config.jobs.adzunaAppId && config.jobs.adzunaAppKey),
  async search({ title, country, limit }: SearchParams): Promise<Job[]> {
    const cc = ADZUNA_COUNTRY[country];
    const url = new URL(`https://api.adzuna.com/v1/api/jobs/${cc}/search/1`);
    url.searchParams.set("app_id", config.jobs.adzunaAppId);
    url.searchParams.set("app_key", config.jobs.adzunaAppKey);
    url.searchParams.set("what", title);
    url.searchParams.set("results_per_page", String(limit));
    url.searchParams.set("salary_include_unknown", "0");

    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Adzuna ${res.status}`);
    const data = (await res.json()) as { results?: AdzunaJob[] };

    return (data.results ?? []).map((r) => ({
      id: `adzuna:${r.id}`,
      source: "adzuna",
      title: r.title,
      company: r.company?.display_name ?? "Unknown",
      location: r.location?.display_name ?? country,
      country,
      salaryMinUsd: toUsd(r.salary_min, ADZUNA_CURRENCY[country]),
      salaryMaxUsd: toUsd(r.salary_max, ADZUNA_CURRENCY[country]),
      url: r.redirect_url,
      applyKind: "external", // Adzuna links out; classify on click-through.
      description: r.description,
      postedAt: r.created,
    }));
  },
};

interface AdzunaJob {
  id: string;
  title: string;
  description?: string;
  redirect_url: string;
  created?: string;
  salary_min?: number;
  salary_max?: number;
  company?: { display_name?: string };
  location?: { display_name?: string };
}
