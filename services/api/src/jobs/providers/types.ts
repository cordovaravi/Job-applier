import type { Country, Job } from "@job-applier/shared";

export interface SearchParams {
  title: string;
  country: Country;
  limit: number;
}

export interface JobProvider {
  name: string;
  enabled(): boolean;
  search(params: SearchParams): Promise<Job[]>;
}
