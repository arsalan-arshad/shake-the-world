import {
  createDb,
  databaseHostForLogs,
  resolveDatabaseUrl,
  type Db,
} from "@stw/db";
import { sql } from "drizzle-orm";

let _db: Db | null = null;

export function getDb(): Db {
  if (!_db) {
    const url = resolveDatabaseUrl();
    if (!url) {
      throw new Error(
        "DATABASE_URL is required (or DATABASE_PRIVATE_URL on Railway)",
      );
    }
    console.log(
      `[@stw/worker] postgres target host=${databaseHostForLogs(url)}`,
    );
    _db = createDb(url, { max: 5, connect_timeout: 30 });
  }
  return _db;
}

/** Retry until Postgres accepts a simple query (private DNS / cold start). */
export async function waitForDatabase(opts?: {
  attempts?: number;
  delayMs?: number;
}): Promise<void> {
  const attempts = opts?.attempts ?? 12;
  const delayMs = opts?.delayMs ?? 2_500;
  const url = resolveDatabaseUrl();
  if (!url) {
    throw new Error(
      "DATABASE_URL is required (or DATABASE_PRIVATE_URL on Railway)",
    );
  }
  console.log(
    `[@stw/worker] waiting for postgres host=${databaseHostForLogs(url)}`,
  );

  let lastErr: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      _db = null;
      const db = getDb();
      await db.execute(sql`select 1`);
      console.log(`[@stw/worker] postgres ready (attempt ${i}/${attempts})`);
      return;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[@stw/worker] postgres not ready attempt=${i}/${attempts}: ${msg}`,
      );
      _db = null;
      if (i < attempts) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error(`postgres unavailable after ${attempts} attempts`);
}
