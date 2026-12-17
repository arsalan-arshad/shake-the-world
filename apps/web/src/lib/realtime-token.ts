import { SignJWT } from "jose";
import {
  REALTIME_TOKEN_AUD,
  REALTIME_TOKEN_TTL_SEC,
  resolveAuthSecret,
} from "@stw/shared";

export async function mintRealtimeToken(opts: {
  userId?: string | null;
}): Promise<{ token: string; expiresIn: number } | null> {
  const secret = resolveAuthSecret(process.env);
  if (!secret) return null;

  const expiresIn = REALTIME_TOKEN_TTL_SEC;
  const payload: Record<string, unknown> = {
    aud: REALTIME_TOKEN_AUD,
  };
  if (opts.userId) {
    payload.sub = opts.userId;
  } else {
    payload.guest = true;
  }

  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${expiresIn}s`)
    .setAudience(REALTIME_TOKEN_AUD)
    .sign(new TextEncoder().encode(secret));

  return { token, expiresIn };
}
