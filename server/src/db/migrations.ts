import type { Database } from "better-sqlite3";

/**
 * Orangery's own tables, one entry per schema version. The accounts tables (auth_*) are ward-auth's and
 * migrate themselves, outside this list.
 */
export const migrations: readonly string[] = [];

export function migrate(db: Database, list: readonly string[] = migrations): void {
  db.transaction(() => {
    const current = db.pragma("user_version", { simple: true }) as number;
    if (current > list.length) {
      throw new Error(
        `The database is at schema version ${current}, but this server only knows ${list.length}. Run a newer server.`,
      );
    }
    for (const sql of list.slice(current)) db.exec(sql);
    if (list.length > current) db.pragma(`user_version = ${list.length}`);
  }).immediate();
}
