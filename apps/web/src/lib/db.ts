import { createDb, resolveDatabaseUrl } from "@stw/db";

let _db: ReturnType<typeof createDb> | null = null;

export function getDb() {
  if (!_db) {
    _db = createDb(resolveDatabaseUrl());
  }
  return _db;
}
