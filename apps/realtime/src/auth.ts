import { jwtVerify } from "jose";
import {
  REALTIME_TOKEN_AUD,
  resolveAuthSecret,
  type RealtimeTokenPayload,
} from "@stw/shared";

export type SocketAuth = {
  userId: string | null;
  guest: boolean;
};

/**
 * Verify handshake JWT. When AUTH_SECRET is unset, returns null so the
 * server can soft-allow (local / pre-secret deploy) without inventing keys.
 */
export async function verifyRealtimeToken(
  token: unknown,
): Promise<SocketAuth | null> {
  if (typeof token !== "string" || token.length < 8) return null;
  const secret = resolveAuthSecret(process.env);
  if (!secret) return null;

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ["HS256"],
      audience: REALTIME_TOKEN_AUD,
    });
    const userId =
      typeof payload.sub === "string" && payload.sub.length > 0
        ? payload.sub
        : null;
    const guest = Boolean(payload.guest) || !userId;
    const claims: RealtimeTokenPayload = {
      aud: REALTIME_TOKEN_AUD,
      ...(userId ? { sub: userId } : {}),
      ...(guest ? { guest: true } : {}),
    };
    void claims;
    return { userId, guest };
  } catch {
    return null;
  }
}

export function authSecretConfigured(): boolean {
  return Boolean(resolveAuthSecret(process.env));
}
