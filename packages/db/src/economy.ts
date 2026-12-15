import { and, eq, gte, sql } from "drizzle-orm";
import type { OrbReason } from "@stw/shared";
import type { Db } from "./client";
import { orbLedger, users } from "./schema";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbLike = Db | Tx;

export class OrbError extends Error {
  constructor(
    message: string,
    readonly code: "insufficient" | "not_found" | "conflict" = "conflict",
  ) {
    super(message);
  }
}

/** Append ledger row + update balance in the same unit of work. */
export async function applyOrbDelta(
  db: DbLike,
  opts: {
    userId: string;
    delta: number;
    reason: OrbReason | string;
    refType?: string | null;
    refId?: string | null;
  },
) {
  if (opts.delta === 0) {
    const [u] = await db
      .select({ orbBalance: users.orbBalance })
      .from(users)
      .where(eq(users.id, opts.userId))
      .limit(1);
    if (!u) throw new OrbError("User not found", "not_found");
    return { balance: u.orbBalance };
  }

  if (opts.delta < 0) {
    const need = -opts.delta;
    const [updated] = await db
      .update(users)
      .set({
        orbBalance: sql`${users.orbBalance} - ${need}`,
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, opts.userId), gte(users.orbBalance, need)))
      .returning({ orbBalance: users.orbBalance });
    if (!updated) {
      throw new OrbError("Not enough orbs", "insufficient");
    }
    await db.insert(orbLedger).values({
      userId: opts.userId,
      delta: opts.delta,
      reason: opts.reason,
      refType: opts.refType ?? null,
      refId: opts.refId ?? null,
    });
    return { balance: updated.orbBalance };
  }

  const [updated] = await db
    .update(users)
    .set({
      orbBalance: sql`${users.orbBalance} + ${opts.delta}`,
      updatedAt: new Date(),
    })
    .where(eq(users.id, opts.userId))
    .returning({ orbBalance: users.orbBalance });
  if (!updated) throw new OrbError("User not found", "not_found");

  await db.insert(orbLedger).values({
    userId: opts.userId,
    delta: opts.delta,
    reason: opts.reason,
    refType: opts.refType ?? null,
    refId: opts.refId ?? null,
  });
  return { balance: updated.orbBalance };
}

/** Credit once per (user, reason, ref) — skips if ledger already has that ref. */
export async function creditOrbsOnce(
  db: Db,
  opts: {
    userId: string;
    delta: number;
    reason: OrbReason | string;
    refType: string;
    refId: string;
  },
) {
  if (opts.delta <= 0) return { balance: null as number | null, credited: false };

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: orbLedger.id })
      .from(orbLedger)
      .where(
        and(
          eq(orbLedger.userId, opts.userId),
          eq(orbLedger.reason, opts.reason),
          eq(orbLedger.refType, opts.refType),
          eq(orbLedger.refId, opts.refId),
        ),
      )
      .limit(1);
    if (existing) {
      const [u] = await tx
        .select({ orbBalance: users.orbBalance })
        .from(users)
        .where(eq(users.id, opts.userId))
        .limit(1);
      return { balance: u?.orbBalance ?? null, credited: false };
    }
    const res = await applyOrbDelta(tx, opts);
    return { balance: res.balance, credited: true };
  });
}
