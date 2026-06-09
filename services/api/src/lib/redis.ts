import Redis from "ioredis";
import { config } from "../config.js";

// Lazy Redis used for caching job-search results. If Redis is unavailable the
// cache helpers below degrade to no-ops so the API keeps working.
let client: Redis | null = null;

function getClient(): Redis | null {
  if (client) return client;
  try {
    client = new Redis(config.redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    client.on("error", () => {
      /* swallow — cache is best-effort */
    });
    void client.connect().catch(() => {});
    return client;
  } catch {
    return null;
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const c = getClient();
  if (!c) return null;
  try {
    const raw = await c.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const c = getClient();
  if (!c) return;
  try {
    await c.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    /* best-effort */
  }
}
