import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { cities } from "@stw/db";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Active city picker list (no GPS / no IP lookup). */
export async function GET() {
  const db = getDb();
  const rows = await db
    .select({
      id: cities.id,
      slug: cities.slug,
      name: cities.name,
      countryCode: cities.countryCode,
    })
    .from(cities)
    .where(eq(cities.active, true))
    .orderBy(asc(cities.name));

  return NextResponse.json({
    serverTime: Date.now(),
    cities: rows,
  });
}
