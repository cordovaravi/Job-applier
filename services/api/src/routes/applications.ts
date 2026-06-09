import type { FastifyInstance } from "fastify";
import type { ApplicationView } from "@job-applier/shared";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import type { AuthedRequest } from "../auth/firebase.js";
import { authenticate } from "../auth/firebase.js";
import { prisma } from "../lib/prisma.js";
import { consumeApplicationCredit, getQuota, QuotaExceededError } from "../applications/quota.js";

const applySchema = z.object({ jobId: z.string().min(1) });

function toView(a: {
  id: string;
  jobId: string;
  status: string;
  attempts: number;
  screenshotUrl: string | null;
  failureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  job: { title: string; company: string };
}): ApplicationView {
  return {
    id: a.id,
    jobId: a.jobId,
    jobTitle: a.job.title,
    company: a.job.company,
    status: a.status as ApplicationView["status"],
    attempts: a.attempts,
    screenshotUrl: a.screenshotUrl ?? undefined,
    failureReason: a.failureReason ?? undefined,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

export async function applicationRoutes(app: FastifyInstance): Promise<void> {
  // Quota status (for the paywall UI).
  app.get("/quota", { preHandler: authenticate }, async (req) => {
    const { userId } = req as AuthedRequest;
    return getQuota(userId);
  });

  // Enqueue an auto-apply. Quota gate + enqueue happen in one transaction.
  app.post("/applications", { preHandler: authenticate }, async (req, reply) => {
    const { userId } = req as AuthedRequest;
    const parsed = applySchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "jobId required" });
    const { jobId } = parsed.data;

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) return reply.code(404).send({ error: "Job not found" });

    // Resume must exist before we can auto-apply.
    const profile = await prisma.resumeProfile.findUnique({ where: { userId } });
    if (!profile || profile.needsOcr) {
      return reply.code(409).send({ error: "Upload a readable resume before applying." });
    }

    // Idempotency: if an application already exists, return it without charging.
    const existing = await prisma.application.findUnique({
      where: { userId_jobId: { userId, jobId } },
      include: { job: { select: { title: true, company: true } } },
    });
    if (existing) return { application: toView(existing), deduped: true };

    try {
      const created = await prisma.$transaction(async (tx) => {
        await consumeApplicationCredit(tx, userId);
        return tx.application.create({
          data: { userId, jobId, status: "QUEUED" },
          include: { job: { select: { title: true, company: true } } },
        });
      });
      return reply.code(201).send({ application: toView(created) });
    } catch (err) {
      if (err instanceof QuotaExceededError) {
        return reply.code(402).send({ error: err.message, code: "QUOTA_EXCEEDED" });
      }
      // Unique-constraint race: another request created it first — return it.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const row = await prisma.application.findUnique({
          where: { userId_jobId: { userId, jobId } },
          include: { job: { select: { title: true, company: true } } },
        });
        if (row) return { application: toView(row), deduped: true };
      }
      throw err;
    }
  });

  // List the user's applications (status polling).
  app.get("/applications", { preHandler: authenticate }, async (req) => {
    const { userId } = req as AuthedRequest;
    const rows = await prisma.application.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { job: { select: { title: true, company: true } } },
    });
    return { applications: rows.map(toView) };
  });

  app.get("/applications/:id", { preHandler: authenticate }, async (req, reply) => {
    const { userId } = req as AuthedRequest;
    const { id } = req.params as { id: string };
    const row = await prisma.application.findFirst({
      where: { id, userId },
      include: { job: { select: { title: true, company: true } } },
    });
    if (!row) return reply.code(404).send({ error: "Not found" });
    return { application: toView(row) };
  });
}
