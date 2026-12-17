import { NextResponse } from "next/server";
import { CONFIG } from "@stw/shared";
import { resolveDatabaseUrl } from "@stw/db";

export const dynamic = "force-dynamic";

export function GET() {
  const hasDatabaseUrl = Boolean(resolveDatabaseUrl());
  return NextResponse.json({
    ok: true,
    service: "web",
    domains: CONFIG.domains,
    /** Booleans only — helps ops confirm Auth.js email prerequisites without secrets. */
    auth: {
      hasDatabaseUrl,
      hasResendKey: Boolean(process.env["AUTH_RESEND_KEY"]),
      hasGoogle: Boolean(
        process.env["AUTH_GOOGLE_ID"] && process.env["AUTH_GOOGLE_SECRET"],
      ),
      hasAuthSecret: Boolean(
        process.env["AUTH_SECRET"] || process.env["NEXTAUTH_SECRET"],
      ),
    },
  });
}
