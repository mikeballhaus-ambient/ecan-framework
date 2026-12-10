import type Database from "better-sqlite3";

type DbFactory = () => Database.Database;

let getDbFn: DbFactory | null = null;

/**
 * Host apps must call this once after opening their SQLite database
 * (pass the host's `getDb` factory).
 */
export function configureEcanSqlite(getDb: DbFactory): void {
  getDbFn = getDb;
}

export function ecanDb(): Database.Database {
  if (!getDbFn) {
    throw new Error(
      "@ecan-framework/node: SQLite not configured — call configureEcanSqlite() first",
    );
  }
  return getDbFn();
}

export function isEcanSqliteConfigured(): boolean {
  return getDbFn !== null;
}
