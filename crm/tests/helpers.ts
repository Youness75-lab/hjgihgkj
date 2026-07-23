import type Database from "better-sqlite3";
import { createTestDb, now } from "@/lib/db";
import { newId } from "@/lib/id";
import { hashPassword } from "@/lib/password";
import type { Profile, Role } from "@/domain/types";
import { createLead } from "@/lib/services/leads";

export function testDb(): Database.Database {
  return createTestDb();
}

export function makeUser(db: Database.Database, role: Role, name = `User ${role}`): Profile {
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, phone, role, active, available_for_assignment, password_hash, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, NULL, ?, 1, 1, ?, 0, ?, ?)`,
  ).run(id, name, `${id}@test.local`, role, hashPassword("password123"), ts, ts);
  return db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(id) as Profile;
}

let phoneCounter = 600000000;

export function makeLead(db: Database.Database, user: Profile, overrides: Partial<Parameters<typeof createLead>[2]> = {}) {
  phoneCounter += 1;
  const r = createLead(db, user, {
    display_name: "Lead Test",
    whatsapp_number: `0${phoneCounter}`,
    country_code: "+212",
    contact_type: "Agent immobilier",
    source: "Meta Ads",
    ...overrides,
  });
  if (!r.ok) throw new Error(`makeLead : ${r.error}`);
  return r.data;
}
