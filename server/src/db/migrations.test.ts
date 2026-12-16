import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { migrate, migrations } from "./migrations.js";
import { databasePath, openDb, type Db } from "./open.js";

const opened: Db[] = [];
const dirs: string[] = [];
afterEach(() => {
  for (const db of opened.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "orangery-db-"));
  dirs.push(dir);
  return dir;
}

function open(path = ":memory:"): Db {
  const db = openDb(path);
  opened.push(db);
  return db;
}

const version = (db: Database.Database) => db.pragma("user_version", { simple: true });

describe("openDb", () => {
  it("creates <dataDir>/orangery.db, its directory included, in WAL mode with foreign keys on", () => {
    const dataDir = join(tempDir(), "nested", "data");
    const db = open(databasePath(dataDir));
    expect(existsSync(join(dataDir, "orangery.db"))).toBe(true);
    expect(db.pragma("journal_mode", { simple: true })).toBe("wal");
    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
    expect(version(db)).toBe(migrations.length);
  });

  it("leaves a migrated database as it is on the next open", () => {
    const path = databasePath(tempDir());
    openDb(path).close();
    expect(version(open(path))).toBe(migrations.length);
  });

  it("has the accounts table", () => {
    const db = open();
    const row = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'auth_users'").get();
    expect(row).toEqual({ name: "auth_users" });
  });
});

describe("migrate", () => {
  it("runs only the steps past user_version, in order", () => {
    const db = new Database(":memory:");
    try {
      const list = ["CREATE TABLE one (id INTEGER)", "CREATE TABLE two (id INTEGER)"];
      migrate(db, list.slice(0, 1));
      expect(version(db)).toBe(1);
      migrate(db, list);
      expect(version(db)).toBe(2);
      const names = db
        .prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all()
        .map((row) => row.name);
      expect(names).toEqual(["one", "two"]);
    } finally {
      db.close();
    }
  });

  it("refuses a database newer than the server", () => {
    const db = new Database(":memory:");
    try {
      db.pragma("user_version = 3");
      expect(() => migrate(db, ["SELECT 1"])).toThrow("schema version 3");
    } finally {
      db.close();
    }
  });

  it("gives owners from before the plants the mint, on the sill, with their full days credited to it", () => {
    const db = new Database(":memory:");
    try {
      db.exec("CREATE TABLE auth_users (id TEXT PRIMARY KEY)");
      migrate(db, migrations.slice(0, 1));
      db.exec(`
        INSERT INTO auth_users (id) VALUES ('u1');
        INSERT INTO owners (user_id, first_day, created_at) VALUES ('u1', '2027-03-01', '2027-03-01T08:00:00Z');
        INSERT INTO days (user_id, day, bottles, changed_at) VALUES
          ('u1', '2027-03-01', 4, 'x'), ('u1', '2027-03-02', 3, 'x');
      `);
      migrate(db);
      expect(db.prepare("SELECT sill_plant FROM owners").get()).toEqual({ sill_plant: "mint" });
      expect(db.prepare("SELECT plant, owned_at FROM owned_plants").all()).toEqual([
        { plant: "mint", owned_at: "2027-03-01T08:00:00Z" },
      ]);
      expect(db.prepare("SELECT day, credited_to FROM days ORDER BY day").all()).toEqual([
        { day: "2027-03-01", credited_to: "mint" },
        { day: "2027-03-02", credited_to: null },
      ]);

      db.exec(`
        INSERT INTO auth_users (id) VALUES ('u2');
        INSERT INTO owners (user_id, first_day, created_at) VALUES ('u2', '2027-03-05', '2027-03-05T08:00:00Z');
      `);
      expect(db.prepare("SELECT plant FROM owned_plants WHERE user_id = 'u2'").all()).toEqual([{ plant: "mint" }]);
    } finally {
      db.close();
    }
  });
});
