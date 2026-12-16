import { eq } from "drizzle-orm";
import { createDb } from "./client";
import {
  bannedKeywords,
  cities,
  featureFlags,
  seasons,
  settings,
  users,
} from "./schema";

const db = createDb();

const flagDefaults = [
  { key: "raids.real_world", enabled: true, description: "Real-world unfollow raids" },
  { key: "heist", enabled: true, description: "Spotlight Heist" },
  { key: "fan_wall", enabled: true, description: "Main Character fan wall" },
  { key: "uploads", enabled: true, description: "Proof uploads" },
  { key: "push", enabled: true, description: "Web push" },
] as const;

const citySeed = [
  { slug: "karachi", name: "Karachi", countryCode: "PK", lat: 24.8607, lng: 67.0011, timezone: "Asia/Karachi" },
  { slug: "lahore", name: "Lahore", countryCode: "PK", lat: 31.5204, lng: 74.3587, timezone: "Asia/Karachi" },
  { slug: "london", name: "London", countryCode: "GB", lat: 51.5074, lng: -0.1278, timezone: "Europe/London" },
  { slug: "new-york", name: "New York", countryCode: "US", lat: 40.7128, lng: -74.006, timezone: "America/New_York" },
  { slug: "tokyo", name: "Tokyo", countryCode: "JP", lat: 35.6762, lng: 139.6503, timezone: "Asia/Tokyo" },
  { slug: "sao-paulo", name: "São Paulo", countryCode: "BR", lat: -23.5505, lng: -46.6333, timezone: "America/Sao_Paulo" },
  { slug: "lagos", name: "Lagos", countryCode: "NG", lat: 6.5244, lng: 3.3792, timezone: "Africa/Lagos" },
  { slug: "dubai", name: "Dubai", countryCode: "AE", lat: 25.2048, lng: 55.2708, timezone: "Asia/Dubai" },
] as const;

for (const city of citySeed) {
  const existing = await db.select().from(cities).where(eq(cities.slug, city.slug)).limit(1);
  if (existing.length === 0) {
    await db.insert(cities).values(city);
  }
}

for (const flag of flagDefaults) {
  await db
    .insert(featureFlags)
    .values(flag)
    .onConflictDoUpdate({
      target: featureFlags.key,
      set: { description: flag.description },
    });
}

await db
  .insert(settings)
  .values({ key: "schedule_preset", value: process.env.SCHEDULE_PRESET ?? "production" })
  .onConflictDoNothing();

const seasonRows = await db.select().from(seasons).limit(1);
if (seasonRows.length === 0) {
  const now = new Date();
  const ends = new Date(now.getTime() + 28 * 24 * 60 * 60 * 1000);
  await db.insert(seasons).values({
    number: 1,
    name: "Season 1",
    startsAt: now,
    endsAt: ends,
    status: "active",
  });
}

/** Optional bootstrap admin via ADMIN_BOOTSTRAP_EMAIL (Auth.js user must exist or be created empty). */
const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
if (adminEmail) {
  const found = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);
  if (found[0]) {
    if (found[0].role !== "admin") {
      await db.update(users).set({ role: "admin" }).where(eq(users.id, found[0].id));
      console.log("[@stw/db] promoted existing user to admin");
    }
  } else {
    await db.insert(users).values({
      email: adminEmail,
      name: "Admin",
      role: "admin",
      ageGateOk: true,
    });
    console.log("[@stw/db] created bootstrap admin user (sign in with this email)");
  }
}

const keywordSeed = [
  { keyword: "password", reason: "Never ask for credentials" },
  { keyword: "credential", reason: "Never ask for credentials" },
  { keyword: "dm me", reason: "No private DMs / harassment vectors" },
] as const;
for (const row of keywordSeed) {
  await db.insert(bannedKeywords).values(row).onConflictDoNothing();
}

console.log("[@stw/db] seed complete");
process.exit(0);
