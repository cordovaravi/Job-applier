import type { FastifyInstance } from "fastify";
import type { Country } from "@job-applier/shared";
import { SUPPORTED_COUNTRIES } from "@job-applier/shared";
import { z } from "zod";
import { authenticate } from "../auth/firebase.js";
import { searchJobs } from "../jobs/search.js";

const querySchema = z.object({
  title: z.string().min(1).default("Software Engineer"),
  country: z.enum(["US", "GB", "CA"]).default("US"),
  limit: z.coerce.number().min(1).max(50).default(20),
});

export async function jobRoutes(app: FastifyInstance): Promise<void> {
  app.get("/jobs/search", { preHandler: authenticate }, async (req, reply) => {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid query", details: parsed.error.flatten() });
    }
    const { title, country, limit } = parsed.data;
    const jobs = await searchJobs(title, country as Country, limit);
    return { jobs, count: jobs.length };
  });

  app.get("/jobs/countries", async () => ({ countries: SUPPORTED_COUNTRIES }));
}
