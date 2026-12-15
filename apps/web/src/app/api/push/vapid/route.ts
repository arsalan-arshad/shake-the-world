import { isFeatureEnabled } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

/** Public VAPID key for Web Push subscribe (safe to expose). */
export async function GET() {
  if (!(await isFeatureEnabled("push", true))) {
    return Response.json({ error: "push_disabled" }, { status: 403 });
  }
  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? process.env.VAPID_PUBLIC_KEY;
  if (!publicKey) {
    return Response.json({ error: "vapid_unconfigured" }, { status: 503 });
  }
  return Response.json({ publicKey });
}
