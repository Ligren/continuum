import { createDb, type Database } from "@continuum/db";

let _db: Database | null = null;

export function getDb(): Database {
  if (!_db) {
    _db = createDb(process.env.DATABASE_URL!);
  }
  return _db;
}

export const db = new Proxy({} as Database, {
  get(_, prop) {
    return (getDb() as unknown as Record<string | symbol, unknown>)[prop];
  },
});
