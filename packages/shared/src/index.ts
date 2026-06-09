// Shared contracts between the mobile app and the API.
// Keep this dependency-free so it can be imported anywhere.

export type Country = "US" | "GB" | "CA";

export const SUPPORTED_COUNTRIES: Country[] = ["US", "GB", "CA"];

export type ApplicationStatus =
  | "QUEUED"
  | "RUNNING"
  | "SUBMITTED"
  | "NEEDS_HUMAN"
  | "FAILED";

export interface ResumeProfile {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  headline?: string;
  summary?: string;
  skills: string[];
  yearsExperience?: number;
  workHistory: Array<{
    company: string;
    title: string;
    startDate?: string;
    endDate?: string;
    description?: string;
  }>;
  education: Array<{
    institution: string;
    degree?: string;
    field?: string;
    endDate?: string;
  }>;
  // Job titles the parser/AI suggests the user is qualified for.
  suggestedTitles: string[];
}

export interface Job {
  id: string;
  source: string; // "adzuna" | "greenhouse" | "mock" | ...
  title: string;
  company: string;
  location: string;
  country: Country;
  salaryMinUsd?: number;
  salaryMaxUsd?: number;
  url: string; // application/listing URL
  applyKind: "greenhouse" | "lever" | "generic" | "external";
  description?: string;
  postedAt?: string;
}

export interface ApplicationView {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  status: ApplicationStatus;
  attempts: number;
  screenshotUrl?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuotaView {
  freeLimit: number;
  freeUsed: number;
  hasActiveSubscription: boolean;
  canApply: boolean;
}
