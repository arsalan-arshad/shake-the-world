import { NextResponse } from "next/server";
import { CONFIG } from "@stw/shared";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "web",
    domains: CONFIG.domains,
  });
}
