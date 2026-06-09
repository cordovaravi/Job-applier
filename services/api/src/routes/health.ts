import type { FastifyInstance } from "fastify";
import { usingLiveAnthropic, usingLiveJobs } from "../config.js";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", async () => ({
    status: "ok",
    mode: {
      jobs: usingLiveJobs() ? "live" : "mock",
      ai: usingLiveAnthropic() ? "claude" : "stub",
    },
    time: new Date().toISOString(),
  }));
}
