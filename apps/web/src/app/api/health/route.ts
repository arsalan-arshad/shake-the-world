import { NextResponse } from "next/server";
import { CONFIG } from "@stw/shared";
import { resolveDatabaseUrl } from "@stw/db";
import { probeAuthAdapter } from "@/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasDatabaseUrl = Boolean(resolveDatabaseUrl());
  const adapterProbe = hasDatabaseUrl
    ? await probeAuthAdapter()
    : {
        hasAdapter: false,
        adapterMethodCount: 0,
        getUserByEmailOk: false,
        error: "no_database_url",
      };

  return NextResponse.json({
    ok: true,
    service: "web",
    domains: CONFIG.domains,
    /** Booleans / counts only — no secrets. */
    auth: {
      hasDatabaseUrl,
      hasResendKey: Boolean(process.env["AUTH_RESEND_KEY"]),
      hasGoogle: Boolean(
        process.env["AUTH_GOOGLE_ID"] && process.env["AUTH_GOOGLE_SECRET"],
      ),
      hasAuthSecret: Boolean(
        process.env["AUTH_SECRET"] || process.env["NEXTAUTH_SECRET"],
      ),
      adapterMethodCount: adapterProbe.adapterMethodCount,
      getUserByEmailOk: adapterProbe.getUserByEmailOk,
      ...(adapterProbe.error ? { adapterError: adapterProbe.error } : {}),
    },
  });
}
