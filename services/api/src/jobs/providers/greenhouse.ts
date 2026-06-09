import type { Country, Job } from "@job-applier/shared";
import { config } from "../../config.js";
import type { JobProvider, SearchParams } from "./types.js";

// Greenhouse exposes a public, ToS-permitted job board API per company board
// token: https://boards-api.greenhouse.io/v1/boards/{token}/jobs
// These map to structured application forms the worker can reliably auto-fill.

function classifyCountry(location: string): Country | null {
  const l = location.toLowerCase();
  if (/\b(uk|united kingdom|england|london|scotland)\b/.test(l)) return "GB";
  if (/\b(canada|toronto|vancouver|ontario|québec|quebec)\b/.test(l)) return "CA";
  if (/\b(usa|united states|u\.s\.|remote, us|, [a-z]{2}\b)/.test(l) || /\b(new york|san francisco|seattle|austin)\b/.test(l))
    return "US";
  return null;
}

export const greenhouseProvider: JobProvider = {
  name: "greenhouse",
  enabled: () => config.jobs.greenhouseBoards.length > 0,
  async search({ title, country, limit }: SearchParams): Promise<Job[]> {
    const wanted = title.toLowerCase();
    const all: Job[] = [];

    for (const board of config.jobs.greenhouseBoards) {
      try {
        const res = await fetch(
          `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`,
          { signal: AbortSignal.timeout(10_000) }
        );
        if (!res.ok) continue;
        const data = (await res.json()) as { jobs?: GhJob[] };
        for (const j of data.jobs ?? []) {
          const loc = j.location?.name ?? "";
          const c = classifyCountry(loc);
          if (!c || c !== country) continue;
          if (!j.title.toLowerCase().includes(wanted.split(" ")[0])) continue;
          all.push({
            id: `greenhouse:${board}:${j.id}`,
            source: "greenhouse",
            title: j.title,
            company: board,
            location: loc,
            country: c,
            url: j.absolute_url,
            applyKind: "greenhouse",
            description: j.content,
            postedAt: j.updated_at,
          });
          if (all.length >= limit) return all;
        }
      } catch {
        /* skip a failing board */
      }
    }
    return all;
  },
};

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  updated_at?: string;
  content?: string;
  location?: { name?: string };
}
