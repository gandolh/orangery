import type { Database } from "better-sqlite3";

const DAY_GLOB = "'[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'";

/**
 * Orangery's own tables, one entry per schema version. The accounts tables (auth_*) are ward-auth's and
 * migrate themselves, outside this list.
 */
export const migrations: readonly string[] = [
  // 1: the owner's first day, and each day's bottles.
  `
  CREATE TABLE owners (
    user_id     TEXT    PRIMARY KEY NOT NULL REFERENCES auth_users (id) ON DELETE CASCADE,
    -- The Bucharest day of the owner's first Today: days before it are never missed.
    first_day   TEXT    NOT NULL CHECK (first_day GLOB ${DAY_GLOB}),
    created_at  TEXT    NOT NULL
  );

  CREATE TABLE days (
    user_id     TEXT    NOT NULL REFERENCES owners (user_id) ON DELETE CASCADE,
    day         TEXT    NOT NULL CHECK (day GLOB ${DAY_GLOB}),
    bottles     INTEGER NOT NULL CHECK (bottles BETWEEN 0 AND 4),
    changed_at  TEXT    NOT NULL,
    PRIMARY KEY (user_id, day)
  ) WITHOUT ROWID;
  `,
];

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
