import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1080, height: 1920 } as const;

export type OgCardKind = "shake" | "big-bang" | "relic" | "revive" | "profile";

export type OgCardInput = {
  kind: OgCardKind;
  title: string;
  subtitle?: string;
  magnitude?: string | null;
  city?: string | null;
  /** Only rendered when privacy=1 / sharePrivate opted in. */
  handle?: string | null;
  privateMode?: boolean;
  footnote?: string;
};

/** Shared 1080×1920 share-card renderer (next/og). */
export function renderOgCard(input: OgCardInput) {
  const showPrivate = Boolean(input.privateMode && input.handle);
  const accent =
    input.kind === "big-bang"
      ? "#ff6b4a"
      : input.kind === "relic"
        ? "#e8b44a"
        : input.kind === "revive"
          ? "#7ec8ff"
          : "#3a8f6a";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(165deg, #050a12 0%, #0a2a4a 45%, #1a1210 100%)",
          color: "#e8f1ff",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 28,
              letterSpacing: 6,
              textTransform: "uppercase",
              opacity: 0.7,
            }}
          >
            Shake the World
          </div>
          <div style={{ fontSize: 64, lineHeight: 1.1, maxWidth: 900 }}>
            {input.title}
          </div>
          {input.subtitle ? (
            <div style={{ fontSize: 36, opacity: 0.85, maxWidth: 860 }}>
              {input.subtitle}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 24,
          }}
        >
          <div
            style={{
              width: 420,
              height: 420,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 30%, #2a6a8a, #0a2a4a 55%, #061220)`,
              border: `6px solid ${accent}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: input.magnitude ? 96 : 48,
              color: accent,
            }}
          >
            {input.magnitude ? `M${input.magnitude}` : "STW"}
          </div>
          {input.city ? (
            <div style={{ fontSize: 34, opacity: 0.9 }}>Epicenter · {input.city}</div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {showPrivate ? (
            <div style={{ fontSize: 30, opacity: 0.85 }}>@{input.handle}</div>
          ) : (
            <div style={{ fontSize: 28, opacity: 0.55 }}>
              Public card · no private profile data
            </div>
          )}
          <div style={{ fontSize: 26, opacity: 0.65 }}>
            {input.footnote ?? "Vote · Shake · Quake — stw.arsalandev.studio"}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}

export function parsePrivateFlag(url: URL): boolean {
  return url.searchParams.get("private") === "1";
}
