import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { mintRealtimeToken } from "@/lib/realtime-token";

export const dynamic = "force-dynamic";

/**
 * GDD: short-lived HS256 JWT for Socket.io.
 * Uses AUTH_SECRET / NEXTAUTH_SECRET (same as Auth.js) — no new secret names.
 * Guests get an anonymous token so the planet/presence stay public.
 */
export async function GET() {
  const session = await auth();
  const minted = await mintRealtimeToken({
    userId: session?.user?.id ?? null,
  });

  if (!minted) {
    return NextResponse.json(
      {
        error: "AUTH_SECRET missing — cannot mint realtime token",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({
    token: minted.token,
    expiresIn: minted.expiresIn,
    guest: !session?.user?.id,
  });
}
