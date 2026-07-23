import type Database from "better-sqlite3";
import { newId } from "../id";
import { now } from "../db";
import { hashPassword } from "../password";
import { hasCapability, PERMISSION_DENIED } from "@/domain/permissions";
import type { Profile, Role } from "@/domain/types";
import type { Result } from "./leads";

export function createTeamMember(
  db: Database.Database,
  user: Profile,
  input: { full_name: string; email: string; password: string; role: Role; phone?: string | null },
): Result<Profile> {
  if (!hasCapability(user.role, "users.manage")) return { ok: false, error: PERMISSION_DENIED };
  if (!input.full_name.trim() || !input.email.trim()) return { ok: false, error: "Nom et e-mail sont obligatoires." };
  if (!input.password || input.password.length < 8) {
    return { ok: false, error: "Le mot de passe doit contenir au moins 8 caractères." };
  }
  const existing = db.prepare(`SELECT 1 FROM profiles WHERE lower(email) = lower(?)`).get(input.email.trim());
  if (existing) return { ok: false, error: "Un compte existe déjà avec cet e-mail." };
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, phone, role, active, available_for_assignment, password_hash, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, 1, ?, 0, ?, ?)`,
  ).run(id, input.full_name.trim(), input.email.trim().toLowerCase(), input.phone ?? null, input.role, hashPassword(input.password), ts, ts);
  return { ok: true, data: db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(id) as Profile };
}

export function updateTeamMember(
  db: Database.Database,
  user: Profile,
  memberId: string,
  input: Partial<{ full_name: string; role: Role; active: boolean; available_for_assignment: boolean; phone: string | null; password: string }>,
): Result<Profile> {
  if (!hasCapability(user.role, "users.manage")) return { ok: false, error: PERMISSION_DENIED };
  const member = db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(memberId) as Profile | undefined;
  if (!member) return { ok: false, error: "Membre introuvable." };
  if (member.id === user.id && input.active === false) {
    return { ok: false, error: "Vous ne pouvez pas désactiver votre propre compte." };
  }
  const ts = now();
  const sets: string[] = ["updated_at = ?"];
  const params: unknown[] = [ts];
  if (input.full_name?.trim()) { sets.push("full_name = ?"); params.push(input.full_name.trim()); }
  if (input.role) { sets.push("role = ?"); params.push(input.role); }
  if (input.active !== undefined) { sets.push("active = ?"); params.push(input.active ? 1 : 0); }
  if (input.available_for_assignment !== undefined) { sets.push("available_for_assignment = ?"); params.push(input.available_for_assignment ? 1 : 0); }
  if (input.phone !== undefined) { sets.push("phone = ?"); params.push(input.phone); }
  if (input.password) {
    if (input.password.length < 8) return { ok: false, error: "Le mot de passe doit contenir au moins 8 caractères." };
    sets.push("password_hash = ?"); params.push(hashPassword(input.password));
  }
  params.push(memberId);
  db.prepare(`UPDATE profiles SET ${sets.join(", ")} WHERE id = ?`).run(...params);
  // Un compte désactivé perd immédiatement ses sessions.
  if (input.active === false) {
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(memberId);
  }
  return { ok: true, data: db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(memberId) as Profile };
}

export function getSetting(db: Database.Database, key: string): string | null {
  const row = db.prepare(`SELECT value FROM app_settings WHERE key = ?`).get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(db: Database.Database, user: Profile, key: string, value: string): Result {
  if (!hasCapability(user.role, "settings.manage")) return { ok: false, error: PERMISSION_DENIED };
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(key, value, now());
  return { ok: true, data: undefined };
}
