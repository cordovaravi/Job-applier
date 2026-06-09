import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { config } from "./config.js";
import { assertEncryptionReady } from "./lib/crypto.js";
import { healthRoutes } from "./routes/health.js";
import { resumeRoutes } from "./routes/resume.js";
import { jobRoutes } from "./routes/jobs.js";
import { applicationRoutes } from "./routes/applications.js";
import { subscriptionRoutes } from "./routes/subscriptions.js";

async function main(): Promise<void> {
  // Fail fast on misconfigured encryption (esp. in production).
  assertEncryptionReady();

  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } }); // 10 MB

  await app.register(healthRoutes);
  await app.register(resumeRoutes);
  await app.register(jobRoutes);
  await app.register(applicationRoutes);
  await app.register(subscriptionRoutes);

  app.setErrorHandler((err, _req, reply) => {
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    app.log.error(err);
    const message = err instanceof Error ? err.message : "Internal error";
    reply.code(status).send({ error: message });
  });

  await app.listen({ port: config.port, host: "0.0.0.0" });
}

main().catch((err) => {
  console.error("Failed to start API:", err);
  process.exit(1);
});
