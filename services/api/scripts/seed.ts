/**
 * Seed a test user + parsed resume + a Greenhouse job and enqueue an
 * application — so the worker's auto-apply path can be exercised end-to-end
 * without the mobile app.
 *
 *   npx tsx scripts/seed.ts [greenhouseUrl]
 */
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const url =
    process.argv[2] ??
    "https://boards.greenhouse.io/embed/job_app?for=greenhouse&token=4690367002";

  const user = await prisma.user.upsert({
    where: { firebaseUid: "dev-test-user" },
    update: {},
    create: { firebaseUid: "dev-test-user", phone: "+14155550100", quota: { create: {} } },
  });

  await prisma.resumeProfile.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      rawText: "Ada Lovelace — Senior Software Engineer. Skills: TypeScript, Node, React.",
      parsed: {
        fullName: "Ada Lovelace",
        email: "ada@example.com",
        phone: "+14155550100",
        location: "Remote, US",
        headline: "Senior Software Engineer",
        skills: ["TypeScript", "Node", "React"],
        workHistory: [],
        education: [],
        suggestedTitles: ["Senior Software Engineer"],
      },
      suggestedTitles: ["Senior Software Engineer"],
    },
  });

  const job = await prisma.job.upsert({
    where: { source_externalId: { source: "seed", externalId: "gh-demo" } },
    update: { url },
    create: {
      source: "seed",
      externalId: "gh-demo",
      title: "Senior Software Engineer",
      company: "Greenhouse Demo Co",
      location: "Remote, US",
      country: "US",
      salaryMinUsd: 160000,
      salaryMaxUsd: 220000,
      url,
      applyKind: "greenhouse",
    },
  });

  const app = await prisma.application.upsert({
    where: { userId_jobId: { userId: user.id, jobId: job.id } },
    update: { status: "QUEUED", failureReason: null, leasedUntil: null },
    create: { userId: user.id, jobId: job.id, status: "QUEUED" },
  });

  console.log("Seeded. Token for API calls (dev bypass):", user.firebaseUid);
  console.log("Queued application:", app.id);
  console.log("Start the worker to process it: cd services/worker && python -m worker.main");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
