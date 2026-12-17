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
  // 2: plants. The coins, each plant's full days, its stage and the mood are derived on every read; only the credit
  // (the plant a full day grew) is stored, because the sill can change after the day filled.
  `
  ALTER TABLE owners ADD COLUMN sill_plant TEXT NOT NULL DEFAULT 'mint';

  -- The plant on the sill when the day became full; NULL while the day is short.
  ALTER TABLE days ADD COLUMN credited_to TEXT;
  UPDATE days SET credited_to = 'mint' WHERE bottles = 4;

  CREATE TABLE owned_plants (
    user_id     TEXT    NOT NULL REFERENCES owners (user_id) ON DELETE CASCADE,
    plant       TEXT    NOT NULL,
    owned_at    TEXT    NOT NULL,
    PRIMARY KEY (user_id, plant)
  ) WITHOUT ROWID;

  CREATE TABLE purchases (
    id          INTEGER PRIMARY KEY,
    user_id     TEXT    NOT NULL REFERENCES owners (user_id) ON DELETE CASCADE,
    plant       TEXT    NOT NULL,
    price       INTEGER NOT NULL CHECK (price >= 0),
    bought_at   TEXT    NOT NULL
  );
  CREATE INDEX purchases_by_owner ON purchases (user_id);

  -- Every owner starts with the mint, on the sill.
  CREATE TRIGGER owners_start_with_the_mint AFTER INSERT ON owners BEGIN
    INSERT INTO owned_plants (user_id, plant, owned_at) VALUES (NEW.user_id, 'mint', NEW.created_at);
  END;
  INSERT INTO owned_plants (user_id, plant, owned_at) SELECT user_id, 'mint', created_at FROM owners;
  `,
  // 3: the evening reminder. Each device's push subscription, and the days a reminder was claimed for.
  `
  CREATE TABLE push_subscriptions (
    id               INTEGER PRIMARY KEY,
    user_id          TEXT    NOT NULL REFERENCES auth_users (id) ON DELETE CASCADE,
    endpoint         TEXT    NOT NULL UNIQUE,
    p256dh           TEXT    NOT NULL,
    auth             TEXT    NOT NULL,
    created_at       TEXT    NOT NULL,
    last_success_at  TEXT
  );
  CREATE INDEX push_subscriptions_user ON push_subscriptions (user_id, id);

  -- Written before the push goes out, so a restart or a second tick never sends a day's reminder twice.
  CREATE TABLE reminders_sent (
    user_id     TEXT    NOT NULL REFERENCES auth_users (id) ON DELETE CASCADE,
    day         TEXT    NOT NULL CHECK (day GLOB ${DAY_GLOB}),
    claimed_at  TEXT    NOT NULL,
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
