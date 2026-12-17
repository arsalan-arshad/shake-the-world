import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/** Prefer private Railway URL when both are set. */
export function resolveDatabaseUrl(
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  // Bracket access: some bundlers inline process.env.NAME at build time.
  return (
    env["DATABASE_URL"]?.trim() ||
    env["DATABASE_PRIVATE_URL"]?.trim() ||
    undefined
  );
}

/** Host (no credentials) for safe ops logs. */
export function databaseHostForLogs(connectionString: string): string {
  try {
    const u = new URL(connectionString);
    const port = u.port || "5432";
    return `${u.hostname}:${port}`;
  } catch {
    return "(unparseable DATABASE_URL)";
  }
}

export type CreateDbOptions = {
  /** Max connections in the pool (default 10). */
  max?: number;
  /** Seconds to wait for TCP connect (default 30). */
  connect_timeout?: number;
  /** Idle socket timeout seconds (default 20). */
  idle_timeout?: number;
};

export function createDb(
  connectionString = resolveDatabaseUrl(),
  options: CreateDbOptions = {},
) {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is required (or DATABASE_PRIVATE_URL on Railway)",
    );
  }
  const client = postgres(connectionString, {
    max: options.max ?? 10,
    // Railway private DNS can be slow right after deploy; default postgres.js
    // connect_timeout (30s) is fine — keep explicit for ops clarity.
    connect_timeout: options.connect_timeout ?? 30,
    idle_timeout: options.idle_timeout ?? 20,
    // Safer behind proxies / connection poolers if a public URL is used.
    prepare: false,
  });
  return drizzle(client, { schema });
}

export type Db = ReturnType<typeof createDb>;
