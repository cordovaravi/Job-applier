import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";

// Minimal RevenueCat-style webhook. RevenueCat is the recommended integration
// because in-app digital subscriptions must route through Apple/Google billing;
// RevenueCat normalizes those into one webhook. A Stripe path can reuse this.
//
// Auth: RevenueCat sends a shared Authorization header you configure in their
// dashboard. We compare it to REVENUECAT_WEBHOOK_SECRET.
export async function subscriptionRoutes(app: FastifyInstance): Promise<void> {
  app.post("/subscriptions/webhook", async (req, reply) => {
    const secret = config.subscriptions.revenueCatWebhookSecret;
    if (secret) {
      const auth = req.headers.authorization;
      if (auth !== `Bearer ${secret}`) {
        return reply.code(401).send({ error: "Invalid webhook signature" });
      }
    }

    const body = req.body as RevenueCatEvent;
    const event = body?.event;
    if (!event?.app_user_id) return reply.code(400).send({ error: "Missing app_user_id" });

    // app_user_id is the user's firebaseUid (set when configuring the SDK).
    const user = await prisma.user.findUnique({ where: { firebaseUid: event.app_user_id } });
    if (!user) return reply.code(202).send({ ok: true, note: "unknown user, ignored" });

    const activeTypes = ["INITIAL_PURCHASE", "RENEWAL", "PRODUCT_CHANGE", "UNCANCELLATION"];
    const inactiveTypes = ["CANCELLATION", "EXPIRATION", "BILLING_ISSUE"];

    let status = "active";
    if (inactiveTypes.includes(event.type)) status = "expired";
    else if (!activeTypes.includes(event.type)) return reply.code(202).send({ ok: true });

    const periodEnd = event.expiration_at_ms ? new Date(event.expiration_at_ms) : undefined;

    await prisma.subscription.upsert({
      where: { userId: user.id },
      update: { provider: "revenuecat", status, currentPeriodEnd: periodEnd },
      create: {
        userId: user.id,
        provider: "revenuecat",
        status,
        currentPeriodEnd: periodEnd,
        externalCustomerId: event.original_app_user_id,
      },
    });

    return { ok: true };
  });
}

interface RevenueCatEvent {
  event?: {
    type: string;
    app_user_id: string;
    original_app_user_id?: string;
    expiration_at_ms?: number;
  };
}
