import { eq } from "drizzle-orm";
import { rounds, shakes, cities } from "@stw/db";
import { getDb } from "@/lib/db";
import {
  parsePrivateFlag,
  renderOgCard,
  type OgCardKind,
} from "@/lib/og-card";

export const dynamic = "force-dynamic";

const KINDS = new Set<OgCardKind>([
  "shake",
  "big-bang",
  "relic",
  "revive",
  "profile",
]);

type Ctx = { params: Promise<{ kind: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { kind: raw } = await ctx.params;
  if (!KINDS.has(raw as OgCardKind)) {
    return new Response("unknown_kind", { status: 404 });
  }
  const kind = raw as OgCardKind;
  const url = new URL(req.url);
  const privateMode = parsePrivateFlag(url);
  const roundId = url.searchParams.get("roundId");
  const handle = privateMode ? url.searchParams.get("handle") : null;

  try {
    if (kind === "shake" || kind === "big-bang") {
      return await shakeCard(kind, roundId, handle, privateMode);
    }
    if (kind === "relic") {
      const slug = url.searchParams.get("slug") ?? "fault-line-shard";
      return renderOgCard({
        kind: "relic",
        title: "Relic kept",
        subtitle: slug.replace(/-/g, " "),
        handle,
        privateMode,
        footnote: "One relic per Big Bang · manual play only",
      });
    }
    if (kind === "revive") {
      return renderOgCard({
        kind: "revive",
        title: "Back from Fade Away",
        subtitle: "A friend pulled you out of the ghost state.",
        handle,
        privateMode,
      });
    }
    // profile
    const name = privateMode
      ? (url.searchParams.get("name") ?? handle ?? "Player")
      : "A shaker";
    return renderOgCard({
      kind: "profile",
      title: name,
      subtitle: privateMode ? "Season profile" : "Public profile card",
      handle,
      privateMode,
    });
  } catch (err) {
    console.error("[og]", err);
    return renderOgCard({
      kind,
      title: "Shake the World",
      subtitle: "Share card unavailable — try again soon.",
    });
  }
}

async function shakeCard(
  kind: "shake" | "big-bang",
  roundId: string | null,
  handle: string | null,
  privateMode: boolean,
) {
  const db = getDb();
  let magnitude: string | null = null;
  let title = kind === "big-bang" ? "Big Bang" : "Quake reveal";
  let city: string | null = null;

  if (roundId) {
    const [round] = await db
      .select()
      .from(rounds)
      .where(eq(rounds.id, roundId))
      .limit(1);
    if (round?.magnitude != null) {
      magnitude = round.magnitude.toFixed(1);
      title = round.title ?? title;
    }
    if (round?.epicenterCityId) {
      const [c] = await db
        .select()
        .from(cities)
        .where(eq(cities.id, round.epicenterCityId))
        .limit(1);
      city = c?.name ?? null;
    }
    if (!magnitude) {
      const [shake] = await db
        .select()
        .from(shakes)
        .where(eq(shakes.roundId, roundId))
        .limit(1);
      if (shake) magnitude = shake.magnitude.toFixed(1);
    }
  }

  return renderOgCard({
    kind,
    title:
      kind === "big-bang"
        ? magnitude && Number(magnitude) >= 9
          ? "Planet Big Bang"
          : "Mega Shake"
        : title,
    subtitle:
      kind === "big-bang"
        ? "Season finale · new world seed"
        : "We shook the real internet.",
    magnitude,
    city,
    handle,
    privateMode,
  });
}
