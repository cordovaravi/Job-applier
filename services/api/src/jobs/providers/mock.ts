import type { Country, Job } from "@job-applier/shared";
import type { JobProvider, SearchParams } from "./types.js";

// Seeded premium listings so the app is fully demoable with no API keys.
// One entry is a Greenhouse-kind job used as the worker's auto-apply proof.
const MOCK_JOBS: Job[] = [
  {
    id: "mock:gh-demo-1",
    source: "mock",
    title: "Senior Software Engineer",
    company: "Greenhouse Demo Co",
    location: "Remote, US",
    country: "US",
    salaryMinUsd: 160000,
    salaryMaxUsd: 220000,
    // Public Greenhouse demo board — override via worker config for live tests.
    url: "https://boards.greenhouse.io/embed/job_app?for=greenhouse&token=4690367002",
    applyKind: "greenhouse",
    description: "Build delightful developer tooling. Auto-apply proof target.",
    postedAt: new Date().toISOString(),
  },
  {
    id: "mock:us-2",
    source: "mock",
    title: "Staff Backend Engineer",
    company: "NorthStar Fintech",
    location: "New York, NY",
    country: "US",
    salaryMinUsd: 190000,
    salaryMaxUsd: 250000,
    url: "https://example.com/apply/northstar-staff-backend",
    applyKind: "generic",
    description: "Own core ledger services. Go, Postgres, Kafka.",
    postedAt: new Date().toISOString(),
  },
  {
    id: "mock:gb-1",
    source: "mock",
    title: "Senior Product Manager",
    company: "Thames Digital",
    location: "London, UK",
    country: "GB",
    salaryMinUsd: 140000,
    salaryMaxUsd: 175000,
    url: "https://example.com/apply/thames-spm",
    applyKind: "generic",
    description: "Lead a 0→1 fintech product. Premium UK role.",
    postedAt: new Date().toISOString(),
  },
  {
    id: "mock:ca-1",
    source: "mock",
    title: "Senior Frontend Engineer",
    company: "Maple Cloud",
    location: "Toronto, ON",
    country: "CA",
    salaryMinUsd: 150000,
    salaryMaxUsd: 185000,
    url: "https://example.com/apply/maple-frontend",
    applyKind: "lever",
    description: "React, TypeScript, design systems. Hybrid Toronto.",
    postedAt: new Date().toISOString(),
  },
  {
    id: "mock:us-3",
    source: "mock",
    title: "Senior DevOps Engineer",
    company: "Atlas Compute",
    location: "Austin, TX",
    country: "US",
    salaryMinUsd: 170000,
    salaryMaxUsd: 210000,
    url: "https://example.com/apply/atlas-devops",
    applyKind: "generic",
    description: "Kubernetes, Terraform, AWS at scale.",
    postedAt: new Date().toISOString(),
  },
];

export const mockProvider: JobProvider = {
  name: "mock",
  enabled: () => true,
  async search({ title, country, limit }: SearchParams): Promise<Job[]> {
    const t = title.toLowerCase().split(" ")[0];
    return MOCK_JOBS.filter(
      (j) => j.country === country && (t === "" || j.title.toLowerCase().includes(t))
    ).slice(0, limit);
  },
};

export function allMockCountries(): Country[] {
  return [...new Set(MOCK_JOBS.map((j) => j.country))];
}
