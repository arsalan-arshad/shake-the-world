import { and, asc, desc, eq, sql } from "drizzle-orm";
import {
  AftershockCompleteSchema,
  applyAftershockMagnitude,
  aftershockBonusFromCompletions,
  aftershockCompletionWeight,
  clampAftershockParentBonus,
  CONFIG,
  type AftershockCompleteInput,
} from "@stw/shared";
import {
  aftershockCompletions,
  aftershocks,
  creditOrbsOnce,
  rounds,
  shakes,
  tasks,
} from "@stw/db";
import { getDb } from "@/lib/db";

export async function listAftershocksForLatestRound() {
  const db = getDb();
  const [round] = await db
    .select()
    .from(rounds)
    .where(sql`${rounds.status} in ('reveal', 'aftershocks', 'settled')`)
    .orderBy(desc(rounds.scheduledAt))
    .limit(1);

  if (!round) {
    return {
      round: null,
      shake: null,
      aftershocks: [] as const,
      parentBonus: 0,
    };
  }

  const [shake] = await db
    .select()
    .from(shakes)
    .where(eq(shakes.roundId, round.id))
    .orderBy(desc(shakes.createdAt))
    .limit(1);

  if (!shake) {
    return {
      round,
      shake: null,
      aftershocks: [] as const,
      parentBonus: 0,
    };
  }

  const rows = await db
    .select({
      id: aftershocks.id,
      status: aftershocks.status,
      scheduledAt: aftershocks.scheduledAt,
      magnitudeBonus: aftershocks.magnitudeBonus,
      taskId: tasks.id,
      title: tasks.title,
      summary: tasks.summary,
      platform: tasks.platform,
      deepLink: tasks.deepLink,
    })
    .from(aftershocks)
    .leftJoin(tasks, eq(aftershocks.taskId, tasks.id))
    .where(eq(aftershocks.parentShakeId, shake.id))
    .orderBy(asc(aftershocks.scheduledAt));

  // Lazily activate due slots (covers missing worker jobs).
  const now = Date.now();
  for (const row of rows) {
    if (
      row.status === "scheduled" &&
      row.scheduledAt.getTime() <= now &&
      round.status === "aftershocks"
    ) {
      await db
        .update(aftershocks)
        .set({ status: "active" })
        .where(
          and(eq(aftershocks.id, row.id), eq(aftershocks.status, "scheduled")),
        );
      row.status = "active";
    }
  }

  const parentBonus = clampAftershockParentBonus(
    rows.reduce((s, r) => s + r.magnitudeBonus, 0),
  );

  return {
    round,
    shake,
    parentBonus,
    aftershocks: rows.map((r) => ({
      id: r.id,
      status: r.status,
      scheduledAt: r.scheduledAt.toISOString(),
      magnitudeBonus: r.magnitudeBonus,
      task: r.taskId
        ? {
            id: r.taskId,
            title: r.title!,
            summary: r.summary!,
            platform: r.platform!,
            deepLink: r.status === "active" ? r.deepLink : null,
          }
        : null,
    })),
  };
}

/**
 * `shakes.magnitude` stays at the reveal-time base.
 * `rounds.magnitude` is display = base + clamped aftershock bonus (≤ +0.5).
 */
async function recomputeParentMagnitude(shakeId: string, roundId: string) {
  const db = getDb();
  const slots = await db
    .select({ magnitudeBonus: aftershocks.magnitudeBonus })
    .from(aftershocks)
    .where(eq(aftershocks.parentShakeId, shakeId));

  const [shake] = await db
    .select()
    .from(shakes)
    .where(eq(shakes.id, shakeId))
    .limit(1);
  if (!shake) return { magnitude: null as number | null, parentBonus: 0 };

  const applied = clampAftershockParentBonus(
    slots.reduce((s, r) => s + r.magnitudeBonus, 0),
  );
  const next = applyAftershockMagnitude(shake.magnitude, applied);
  await db
    .update(rounds)
    .set({ magnitude: next })
    .where(eq(rounds.id, roundId));
  return { magnitude: next, parentBonus: applied };
}

export async function completeAftershock(input: {
  aftershockId: string;
  userId: string;
  body: unknown;
}) {
  const parsed = AftershockCompleteSchema.safeParse(input.body);
  if (!parsed.success) {
    return { ok: false as const, status: 400 as const, error: "Invalid body" };
  }
  const data = parsed.data as AftershockCompleteInput;
  if (data.kind === "link" && !data.linkUrl) {
    return {
      ok: false as const,
      status: 400 as const,
      error: "linkUrl required",
    };
  }

  const db = getDb();
  const [slot] = await db
    .select()
    .from(aftershocks)
    .where(eq(aftershocks.id, input.aftershockId))
    .limit(1);
  if (!slot) {
    return {
      ok: false as const,
      status: 404 as const,
      error: "Aftershock not found",
    };
  }
  if (slot.status !== "active") {
    return {
      ok: false as const,
      status: 409 as const,
      error: `Aftershock not open (status=${slot.status})`,
    };
  }

  const [shake] = await db
    .select()
    .from(shakes)
    .where(eq(shakes.id, slot.parentShakeId))
    .limit(1);
  if (!shake) {
    return {
      ok: false as const,
      status: 404 as const,
      error: "Parent shake missing",
    };
  }

  const [round] = await db
    .select()
    .from(rounds)
    .where(eq(rounds.id, shake.roundId))
    .limit(1);
  if (!round || round.status !== "aftershocks") {
    return {
      ok: false as const,
      status: 409 as const,
      error: "Aftershock window closed",
    };
  }

  const weight = aftershockCompletionWeight(data.kind);
  try {
    await db.insert(aftershockCompletions).values({
      aftershockId: slot.id,
      userId: input.userId,
      kind: data.kind,
      trustWeight: weight,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (
      message.includes("aftershock_completions_user_uidx") ||
      message.toLowerCase().includes("unique")
    ) {
      return {
        ok: false as const,
        status: 409 as const,
        error: "Already completed this aftershock",
      };
    }
    throw err;
  }

  const completions = await db
    .select({ trustWeight: aftershockCompletions.trustWeight })
    .from(aftershockCompletions)
    .where(eq(aftershockCompletions.aftershockId, slot.id));
  const weighted = completions.reduce((s, c) => s + c.trustWeight, 0);
  const slotBonus = aftershockBonusFromCompletions(weighted);

  await db
    .update(aftershocks)
    .set({ magnitudeBonus: slotBonus })
    .where(eq(aftershocks.id, slot.id));

  const mag = await recomputeParentMagnitude(shake.id, round.id);

  const orbs = await creditOrbsOnce(db, {
    userId: input.userId,
    delta: CONFIG.aftershocks.completionReward,
    reason: "aftershock",
    refType: "aftershock",
    refId: slot.id,
  });

  return {
    ok: true as const,
    status: 200 as const,
    aftershockId: slot.id,
    slotBonus,
    parentBonus: mag.parentBonus,
    magnitude: mag.magnitude,
    orbsCredited: orbs.credited ? CONFIG.aftershocks.completionReward : 0,
    balance: orbs.balance,
  };
}
