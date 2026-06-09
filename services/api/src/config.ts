// Central, validated config. Most external keys are optional in dev — the API
// degrades to mock data / stub parsing so the whole flow is demoable offline.

function bool(v: string | undefined, def = false): boolean {
  if (v === undefined) return def;
  return ["1", "true", "yes", "on"].includes(v.toLowerCase());
}

function int(v: string | undefined, def: number): number {
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : def;
}

export const config = {
  port: int(process.env.PORT, 3000),
  nodeEnv: process.env.NODE_ENV ?? "development",

  databaseUrl: process.env.DATABASE_URL ?? "",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",

  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID ?? "",
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL ?? "",
    // Private keys are stored with escaped newlines in .env.
    privateKey: (process.env.FIREBASE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n"),
  },
  // When true (default in dev with no Firebase creds), the bearer token is
  // trusted verbatim as the firebase uid. NEVER enable in production.
  devAuthBypass: bool(process.env.DEV_AUTH_BYPASS, true),

  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY ?? "",
    model: process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8",
  },

  jobs: {
    adzunaAppId: process.env.ADZUNA_APP_ID ?? "",
    adzunaAppKey: process.env.ADZUNA_APP_KEY ?? "",
    greenhouseBoards: (process.env.GREENHOUSE_BOARDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    premiumMinSalaryUsd: int(process.env.PREMIUM_MIN_SALARY_USD, 90000),
  },

  credentialEncryptionKey: process.env.CREDENTIAL_ENCRYPTION_KEY ?? "",

  subscriptions: {
    freeApplicationLimit: int(process.env.FREE_APPLICATION_LIMIT, 5),
    revenueCatWebhookSecret: process.env.REVENUECAT_WEBHOOK_SECRET ?? "",
    stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  },
};

export const usingLiveAnthropic = () => Boolean(config.anthropic.apiKey);
export const usingLiveJobs = () =>
  Boolean(config.jobs.adzunaAppId && config.jobs.adzunaAppKey);
