import { describe, expect, it, vi } from "vitest";
import { consumeApplicationCredit, QuotaExceededError } from "./quota.js";

// A minimal fake of Prisma's TransactionClient capturing just what the quota
// logic touches. Lets us test the gate without a live database.
function fakeTx(opts: {
  subscription?: { status: string; currentPeriodEnd?: Date | null } | null;
  used: number;
}) {
  let used = opts.used;
  return {
    client: {
      subscription: {
        findUnique: vi.fn(async () => opts.subscription ?? null),
      },
      usageQuota: {
        upsert: vi.fn(async () => ({ userId: "u1", freeApplicationsUsed: used })),
        update: vi.fn(async () => {
          used += 1;
          return { userId: "u1", freeApplicationsUsed: used };
        }),
      },
    } as never,
    getUsed: () => used,
  };
}

describe("consumeApplicationCredit", () => {
  it("consumes a free credit when under the limit and unsubscribed", async () => {
    const { client, getUsed } = fakeTx({ used: 0 });
    const consumed = await consumeApplicationCredit(client, "u1");
    expect(consumed).toBe(true);
    expect(getUsed()).toBe(1);
  });

  it("throws QuotaExceededError at the free limit when unsubscribed", async () => {
    const { client } = fakeTx({ used: 5 });
    await expect(consumeApplicationCredit(client, "u1")).rejects.toBeInstanceOf(
      QuotaExceededError
    );
  });

  it("does not consume a credit for an active subscriber", async () => {
    const { client, getUsed } = fakeTx({
      subscription: { status: "active", currentPeriodEnd: null },
      used: 5,
    });
    const consumed = await consumeApplicationCredit(client, "u1");
    expect(consumed).toBe(false);
    expect(getUsed()).toBe(5);
  });

  it("treats an expired subscription as unsubscribed", async () => {
    const { client } = fakeTx({
      subscription: { status: "active", currentPeriodEnd: new Date(Date.now() - 1000) },
      used: 5,
    });
    await expect(consumeApplicationCredit(client, "u1")).rejects.toBeInstanceOf(
      QuotaExceededError
    );
  });
});
