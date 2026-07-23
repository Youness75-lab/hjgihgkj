import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "crm.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  runMigrations(db);
  return db;
}

/** Utilisé par les tests : base en mémoire, isolée par test. */
export function createTestDb(): Database.Database {
  const testDb = new Database(":memory:");
  testDb.pragma("foreign_keys = ON");
  runMigrations(testDb);
  return testDb;
}

/** Utilisé par les tests pour injecter une base en mémoire. */
export function setDb(instance: Database.Database | null) {
  db = instance;
}

export function runMigrations(instance: Database.Database) {
  instance.exec(
    `CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`,
  );
  const dir = findMigrationsDir();
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const applied = new Set(
    (instance.prepare(`SELECT name FROM _migrations`).all() as { name: string }[]).map((r) => r.name),
  );
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    const apply = instance.transaction(() => {
      instance.exec(sql);
      instance
        .prepare(`INSERT INTO _migrations (name, applied_at) VALUES (?, ?)`)
        .run(file, new Date().toISOString());
    });
    apply();
  }
}

function findMigrationsDir(): string {
  let dir = process.cwd();
  for (let i = 0; i < 4; i++) {
    const candidate = path.join(dir, "migrations");
    if (fs.existsSync(candidate)) return candidate;
    dir = path.dirname(dir);
  }
  throw new Error("Dossier migrations introuvable");
}

export function now(): string {
  return new Date().toISOString();
}
