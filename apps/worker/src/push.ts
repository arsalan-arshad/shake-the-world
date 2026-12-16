import { eq, and, isNull, isNotNull, or, sql } from "drizzle-orm";
import {
  featureFlags,
  pushSubscriptions,
  users,
} from "@stw/db";
import {
  CONFIG,
  pushCopy,
  type PushKind,
  type PushPayload,
} from "@stw/shared";
import webpush from "web-push";
import { getDb } from "./db.js";

let configured = false;

function ensureVapid() {
  if (configured) return true;
  const publicKey =
    process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject =
    process.env.VAPID_SUBJECT ?? `mailto:noreply@${CONFIG.domains.web}`;
  if (!publicKey || !privateKey) {
    console.warn("[@stw/worker] push skipped — VAPID keys missing");
    return false;
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
  return true;
}

async function pushEnabled() {
  const db = getDb();
  const [row] = await db
    .select()
    .from(featureFlags)
    .where(eq(featureFlags.key, "push"))
    .limit(1);
  return row?.enabled ?? true;
}

async function sendToRows(
  rows: Array<{
    id: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }>,
  payload: PushPayload,
) {
  if (!ensureVapid()) return { sent: 0, failed: 0 };
  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  const db = getDb();

  for (const row of rows) {
    try {
      await webpush.sendNotification(
        {
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh, auth: row.auth },
        },
        body,
      );
      sent += 1;
    } catch (err) {
      failed += 1;
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await db
          .delete(pushSubscriptions)
          .where(eq(pushSubscriptions.id, row.id));
      } else {
        console.warn("[@stw/worker] push send failed", err);
      }
    }
  }
  return { sent, failed };
}

/** Fan-out a push kind to every stored subscription. */
export async function broadcastPush(
  kind: PushKind,
  opts?: { magnitude?: number | null; roundId?: string },
) {
  if (!(await pushEnabled())) return { sent: 0, failed: 0, skipped: true };
  const copy = pushCopy(kind, { magnitude: opts?.magnitude });
  const payload: PushPayload = {
    kind,
    title: copy.title,
    body: copy.body,
    url: copy.url,
    roundId: opts?.roundId,
  };
  const db = getDb();
  const rows = await db.select().from(pushSubscriptions);
  return sendToRows(rows, payload);
}

/** Notify signed-up team players when a fame raid opens. */
export async function notifyRaidPush() {
  if (!(await pushEnabled())) return { sent: 0, failed: 0, skipped: true };
  const copy = pushCopy("raid_against_you");
  const payload: PushPayload = {
    kind: "raid_against_you",
    title: copy.title,
    body: copy.body,
    url: copy.url,
  };
  const db = getDb();
  const rows = await db
    .select({
      id: pushSubscriptions.id,
      endpoint: pushSubscriptions.endpoint,
      p256dh: pushSubscriptions.p256dh,
      auth: pushSubscriptions.auth,
    })
    .from(pushSubscriptions)
    .innerJoin(users, eq(users.id, pushSubscriptions.userId))
    .where(and(isNull(users.deletedAt), isNotNull(users.team)));
  return sendToRows(rows, payload);
}

/** Warn players who are ghosts or at fame 0 (Fade Away). */
export async function notifyGhostWarnings() {
  if (!(await pushEnabled())) return { sent: 0, failed: 0, skipped: true };
  const copy = pushCopy("ghost_warning");
  const payload: PushPayload = {
    kind: "ghost_warning",
    title: copy.title,
    body: copy.body,
    url: "/friends",
  };
  const db = getDb();
  const rows = await db
    .select({
      id: pushSubscriptions.id,
      endpoint: pushSubscriptions.endpoint,
      p256dh: pushSubscriptions.p256dh,
      auth: pushSubscriptions.auth,
    })
    .from(pushSubscriptions)
    .innerJoin(users, eq(users.id, pushSubscriptions.userId))
    .where(
      and(
        isNull(users.deletedAt),
        or(eq(users.isGhost, true), sql`${users.fame} <= 0`),
      ),
    );
  return sendToRows(rows, payload);
}
