import { z } from "zod";

/** GDD: short-lived HS256 JWT for Socket.io (60s). */
export const REALTIME_TOKEN_TTL_SEC = 60;

/** JWT audience — web mints, realtime verifies. */
export const REALTIME_TOKEN_AUD = "stw-realtime" as const;

export const RealtimeTokenPayloadSchema = z.object({
  /** Signed-in user id when present. */
  sub: z.string().min(1).optional(),
  /** Anonymous presence / public planet viewers. */
  guest: z.boolean().optional(),
  aud: z.literal(REALTIME_TOKEN_AUD),
});

export type RealtimeTokenPayload = z.infer<typeof RealtimeTokenPayloadSchema>;

/** Resolve the shared Auth.js signing secret (no new env names). */
export function resolveAuthSecret(
  env: Record<string, string | undefined>,
): string | null {
  const secret = env.AUTH_SECRET ?? env.NEXTAUTH_SECRET;
  if (!secret || secret.trim().length === 0) return null;
  return secret;
}
