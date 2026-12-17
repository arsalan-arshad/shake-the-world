import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { databaseHostForLogs, resolveDatabaseUrl } from "./client.js";

const connectionString = resolveDatabaseUrl();
if (!connectionString) {
  console.error(
    "[@stw/db] DATABASE_URL (or DATABASE_PRIVATE_URL) is required for migrate",
  );
  process.exit(1);
}

console.log(
  `[@stw/db] migrating via host ${databaseHostForLogs(connectionString)}`,
);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.join(__dirname, "..", "drizzle");

const client = postgres(connectionString, {
  max: 1,
  connect_timeout: 30,
  prepare: false,
});
const db = drizzle(client);

await migrate(db, { migrationsFolder });
await client.end();
console.log("[@stw/db] migrations applied");
