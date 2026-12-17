import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { cities, users } from "@stw/db";
import {
  ProfileUpdateSchema,
  profileComplete,
} from "@stw/shared";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const [row] = await db
    .select({
      id: users.id,
      handle: users.handle,
      name: users.name,
      cityId: users.cityId,
      fame: users.fame,
      orbBalance: users.orbBalance,
      team: users.team,
      isGhost: users.isGhost,
      ageGateOk: users.ageGateOk,
      image: users.image,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  let city: { id: string; name: string; slug: string } | null = null;
  if (row.cityId) {
    const [c] = await db
      .select({ id: cities.id, name: cities.name, slug: cities.slug })
      .from(cities)
      .where(eq(cities.id, row.cityId))
      .limit(1);
    city = c ?? null;
  }

  return NextResponse.json({
    me: {
      id: row.id,
      handle: row.handle,
      name: row.name,
      cityId: row.cityId,
      city,
      fame: row.fame,
      orbBalance: row.orbBalance,
      team: row.team,
      isGhost: row.isGhost,
      ageGateOk: row.ageGateOk,
      image: row.image,
      complete: profileComplete(row),
    },
  });
}

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "write", session.user.id);
  if (limited) return limited;

  const raw = await req.json().catch(() => null);
  const parsed = ProfileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const db = getDb();
  const patch = parsed.data;

  if (patch.cityId) {
    const [city] = await db
      .select({ id: cities.id })
      .from(cities)
      .where(eq(cities.id, patch.cityId))
      .limit(1);
    if (!city) {
      return NextResponse.json({ error: "City not found" }, { status: 400 });
    }
  }

  if (patch.handle) {
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.handle, patch.handle))
      .limit(1);
    if (taken && taken.id !== session.user.id) {
      return NextResponse.json(
        { error: "Handle already taken" },
        { status: 409 },
      );
    }
  }

  const updates: Partial<{
    handle: string;
    name: string | null;
    cityId: string | null;
    updatedAt: Date;
  }> = { updatedAt: new Date() };

  if (patch.handle !== undefined) updates.handle = patch.handle;
  if (patch.name !== undefined) updates.name = patch.name;
  if (patch.cityId !== undefined) updates.cityId = patch.cityId;

  await db.update(users).set(updates).where(eq(users.id, session.user.id));

  const [row] = await db
    .select({
      handle: users.handle,
      name: users.name,
      cityId: users.cityId,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  return NextResponse.json({
    ok: true,
    me: {
      handle: row?.handle ?? null,
      name: row?.name ?? null,
      cityId: row?.cityId ?? null,
      complete: profileComplete(row ?? { handle: null, cityId: null }),
    },
  });
}
