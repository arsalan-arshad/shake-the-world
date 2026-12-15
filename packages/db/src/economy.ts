import { and, eq, gte, sql } from "drizzle-orm";
import type { FameReason, OrbReason } from "@stw/shared";
import type { Db } from "./client";
import { fameEvents, orbLedger, seasonMemberships, users } from "./schema";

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

export class FameError extends Error {
  constructor(
    message: string,
    readonly code: "not_found" | "conflict" = "conflict",
  ) {
    super(message);
  }
}

/** Append fame_events + bump user.fame and optional season membership fame. */
export async function applyFameDelta(
  db: DbLike,
  opts: {
    userId: string;
    delta: number;
    reason: FameReason | string;
    seasonId?: string | null;
    refType?: string | null;
    refId?: string | null;
  },
) {
  if (opts.delta === 0) {
    const [u] = await db
      .select({ fame: users.fame })
      .from(users)
      .where(eq(users.id, opts.userId))
      .limit(1);
    if (!u) throw new FameError("User not found", "not_found");
    return { fame: u.fame };
  }

  const [updated] = await db
    .update(users)
    .set({
      fame: sql`greatest(0, ${users.fame} + ${opts.delta})`,
      updatedAt: new Date(),
    })
    .where(eq(users.id, opts.userId))
    .returning({ fame: users.fame });
  if (!updated) throw new FameError("User not found", "not_found");

  await db.insert(fameEvents).values({
    userId: opts.userId,
    seasonId: opts.seasonId ?? null,
    delta: opts.delta,
    reason: opts.reason,
    refType: opts.refType ?? null,
    refId: opts.refId ?? null,
  });

  if (opts.seasonId) {
    await db
      .update(seasonMemberships)
      .set({
        fame: sql`greatest(0, ${seasonMemberships.fame} + ${opts.delta})`,
      })
      .where(
        and(
          eq(seasonMemberships.seasonId, opts.seasonId),
          eq(seasonMemberships.userId, opts.userId),
        ),
      );
  }

  return { fame: updated.fame };
}

export async function creditFameOnce(
  db: Db,
  opts: {
    userId: string;
    delta: number;
    reason: FameReason | string;
    seasonId?: string | null;
    refType: string;
    refId: string;
  },
) {
  if (opts.delta <= 0) return { fame: null as number | null, credited: false };

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: fameEvents.id })
      .from(fameEvents)
      .where(
        and(
          eq(fameEvents.userId, opts.userId),
          eq(fameEvents.reason, opts.reason),
          eq(fameEvents.refType, opts.refType),
          eq(fameEvents.refId, opts.refId),
        ),
      )
      .limit(1);
    if (existing) {
      const [u] = await tx
        .select({ fame: users.fame })
        .from(users)
        .where(eq(users.id, opts.userId))
        .limit(1);
      return { fame: u?.fame ?? null, credited: false };
    }
    const res = await applyFameDelta(tx, opts);
    return { fame: res.fame, credited: true };
  });
}
