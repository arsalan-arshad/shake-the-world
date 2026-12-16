import { z } from "zod";

/** Web Push notification kinds (Phase 12). */
export const PushKindSchema = z.enum([
  "shake_starting",
  "reveal",
  "raid_against_you",
  "ghost_warning",
]);

export type PushKind = z.infer<typeof PushKindSchema>;

export const PushPayloadSchema = z.object({
  kind: PushKindSchema,
  title: z.string().min(1).max(120),
  body: z.string().max(280).optional(),
  url: z.string().max(500).optional(),
  roundId: z.string().uuid().optional(),
});

export type PushPayload = z.infer<typeof PushPayloadSchema>;

export function pushCopy(
  kind: PushKind,
  opts?: { magnitude?: number | null; dayKey?: string },
): Pick<PushPayload, "title" | "body" | "url"> {
  switch (kind) {
    case "shake_starting":
      return {
        title: "Shake Hour is live",
        body: "Do today's task by hand — no bots. Open Shake the World.",
        url: "/shake",
      };
    case "reveal":
      return {
        title:
          opts?.magnitude != null
            ? `Quake reveal · M${opts.magnitude.toFixed(1)}`
            : "Quake reveal",
        body: "The planet is shaking. Watch the magnitude.",
        url: "/reveal",
      };
    case "raid_against_you":
      return {
        title: "Raid window open",
        body: "A fame raid is underway — defend or strike.",
        url: "/raid",
      };
    case "ghost_warning":
      return {
        title: "Fade Away warning",
        body: "Fame is at 0 — play today or ask a friend to revive you.",
        url: "/friends",
      };
  }
}
