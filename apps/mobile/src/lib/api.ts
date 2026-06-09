import type {
  ApplicationView,
  Job,
  QuotaView,
  ResumeProfile,
} from "@job-applier/shared";
import { API_BASE_URL } from "./config";

// Auth token is set after sign-in (Firebase ID token, or the phone number in
// dev-bypass mode) and sent as a bearer on every request.
let authToken: string | null = null;
export function setAuthToken(token: string | null) {
  authToken = token;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.error ?? `Request failed (${res.status})`) as Error & {
      status: number;
      code?: string;
    };
    err.status = res.status;
    err.code = body.code;
    throw err;
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; mode: Record<string, string> }>("/health"),

  uploadResume: (file: { uri: string; name: string; mimeType?: string }) => {
    const form = new FormData();
    // React Native FormData file shape.
    form.append("resume", {
      uri: file.uri,
      name: file.name,
      type: file.mimeType ?? "application/octet-stream",
    } as unknown as Blob);
    return request<{ profile: ResumeProfile; suggestedTitles: string[] }>("/resume", {
      method: "POST",
      body: form,
    });
  },

  getResume: () => request<{ profile: ResumeProfile; suggestedTitles: string[] }>("/resume"),

  searchJobs: (title: string, country: string) =>
    request<{ jobs: Job[]; count: number }>(
      `/jobs/search?title=${encodeURIComponent(title)}&country=${country}`
    ),

  apply: (jobId: string) =>
    request<{ application: ApplicationView; deduped?: boolean }>("/applications", {
      method: "POST",
      body: JSON.stringify({ jobId }),
    }),

  applications: () => request<{ applications: ApplicationView[] }>("/applications"),

  quota: () => request<QuotaView>("/quota"),
};
