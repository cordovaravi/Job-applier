import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import type { AuthedRequest } from "../auth/firebase.js";
import { authenticate } from "../auth/firebase.js";
import { parseResume } from "../lib/claude.js";
import { prisma } from "../lib/prisma.js";
import { extractResumeText } from "../resume/extract.js";

export async function resumeRoutes(app: FastifyInstance): Promise<void> {
  // Upload + parse a resume (multipart file field "resume").
  app.post("/resume", { preHandler: authenticate }, async (req, reply) => {
    const { userId } = req as AuthedRequest;
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: "No resume file provided" });

    const buffer = await file.toBuffer();
    const { text, needsOcr } = await extractResumeText(
      buffer,
      file.mimetype,
      file.filename
    );

    if (needsOcr) {
      // Don't crash onboarding — let the user know we need a text-based resume.
      const profile = await prisma.resumeProfile.upsert({
        where: { userId },
        update: { rawText: text, parsed: {}, suggestedTitles: [], needsOcr: true },
        create: { userId, rawText: text, parsed: {}, suggestedTitles: [], needsOcr: true },
      });
      return reply.code(422).send({
        error: "Could not read text from this file (looks like a scanned image).",
        needsOcr: true,
        profileId: profile.id,
      });
    }

    const parsed = await parseResume(text);
    const parsedJson = parsed as unknown as Prisma.InputJsonValue;
    const profile = await prisma.resumeProfile.upsert({
      where: { userId },
      update: { rawText: text, parsed: parsedJson, suggestedTitles: parsed.suggestedTitles, needsOcr: false },
      create: {
        userId,
        rawText: text,
        parsed: parsedJson,
        suggestedTitles: parsed.suggestedTitles,
        needsOcr: false,
      },
    });

    return { profileId: profile.id, profile: parsed, suggestedTitles: parsed.suggestedTitles };
  });

  // Fetch the current user's parsed profile.
  app.get("/resume", { preHandler: authenticate }, async (req, reply) => {
    const { userId } = req as AuthedRequest;
    const profile = await prisma.resumeProfile.findUnique({ where: { userId } });
    if (!profile) return reply.code(404).send({ error: "No resume uploaded yet" });
    return { profile: profile.parsed, suggestedTitles: profile.suggestedTitles };
  });
}
