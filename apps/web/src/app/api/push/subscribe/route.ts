import { and, eq } from "drizzle-orm";
import { pushSubscriptions } from "@stw/db";
import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { isFeatureEnabled } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

type Body = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
};

/** Store a Web Push subscription for the signed-in user. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "push", session.user.id);
  if (limited) return limited;
  if (!(await isFeatureEnabled("push", true))) {
    return Response.json({ error: "push_disabled" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Body;
  const endpoint = body.endpoint?.trim();
  const p256dh = body.keys?.p256dh?.trim();
  const authKey = body.keys?.auth?.trim();
  if (!endpoint || !p256dh || !authKey) {
    return Response.json({ error: "invalid_subscription" }, { status: 400 });
  }

  const db = getDb();
  const [existing] = await db
    .select({ userId: pushSubscriptions.userId })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, endpoint))
    .limit(1);
  if (existing && existing.userId !== session.user.id) {
    return Response.json({ error: "subscription_owned" }, { status: 409 });
  }

  await db
    .insert(pushSubscriptions)
    .values({
      userId: session.user.id,
      endpoint,
      p256dh,
      auth: authKey,
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        p256dh,
        auth: authKey,
      },
    });

  return Response.json({ ok: true });
}

/** Remove subscription by endpoint (or all for user if omitted). */
export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "push", session.user.id);
  if (limited) return limited;

  const url = new URL(req.url);
  const endpoint = url.searchParams.get("endpoint");
  const db = getDb();

  if (endpoint) {
    await db
      .delete(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.endpoint, endpoint),
          eq(pushSubscriptions.userId, session.user.id),
        ),
      );
  } else {
    await db
      .delete(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, session.user.id));
  }

  return Response.json({ ok: true });
}
