import type { Prisma } from "@prisma/client";
import type { QuotaView } from "@job-applier/shared";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";

export async function hasActiveSubscription(userId: string): Promise<boolean> {
  const sub = await prisma.subscription.findUnique({ where: { userId } });
  if (!sub) return false;
  if (sub.status !== "active") return false;
  if (sub.currentPeriodEnd && sub.currentPeriodEnd < new Date()) return false;
  return true;
}

export async function getQuota(userId: string): Promise<QuotaView> {
  const [quota, active] = await Promise.all([
    prisma.usageQuota.findUnique({ where: { userId } }),
    hasActiveSubscription(userId),
  ]);
  const used = quota?.freeApplicationsUsed ?? 0;
  const freeLimit = config.subscriptions.freeApplicationLimit;
  return {
    freeLimit,
    freeUsed: used,
    hasActiveSubscription: active,
    canApply: active || used < freeLimit,
  };
}

export class QuotaExceededError extends Error {
  constructor() {
    super("Free application limit reached. Subscribe to apply to more jobs.");
    this.name = "QuotaExceededError";
  }
}

/**
 * Atomically consume one free application if the user has no active
 * subscription. Runs inside the caller's transaction so the check + increment
 * can't race two simultaneous applies past the 5th free.
 *
 * Returns true if a free credit was consumed, false if the user is subscribed
 * (unlimited). Throws QuotaExceededError when out of free credits + unsubscribed.
 */
export async function consumeApplicationCredit(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<boolean> {
  // Subscription check is outside the row lock but re-validated cheaply here.
  const sub = await tx.subscription.findUnique({ where: { userId } });
  const subscribed =
    sub?.status === "active" && (!sub.currentPeriodEnd || sub.currentPeriodEnd >= new Date());
  if (subscribed) return false;

  const quota = await tx.usageQuota.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
  if (quota.freeApplicationsUsed >= config.subscriptions.freeApplicationLimit) {
    throw new QuotaExceededError();
  }
  await tx.usageQuota.update({
    where: { userId },
    data: { freeApplicationsUsed: { increment: 1 } },
  });
  return true;
}
