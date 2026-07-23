import "server-only";
import { cookies } from "next/headers";
import { getDb, now } from "./db";
import { newId } from "./id";
import { hashPassword, verifyPassword } from "./password";
import type { Profile } from "@/domain/types";
import { createHash } from "node:crypto";

const SESSION_COOKIE = "crm_session";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 14; // 14 jours

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function login(email: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const db = getDb();
  const user = db
    .prepare(`SELECT * FROM profiles WHERE lower(email) = lower(?)`)
    .get(email.trim()) as (Profile & { password_hash: string }) | undefined;
  if (!user || !verifyPassword(password, user.password_hash)) {
    return { ok: false, error: "E-mail ou mot de passe incorrect." };
  }
  if (!user.active) {
    return { ok: false, error: "Ce compte a été désactivé. Contactez un administrateur." };
  }
  const token = newId() + newId();
  const expires = new Date(Date.now() + SESSION_DURATION_MS);
  db.prepare(`INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`).run(
    tokenHash(token),
    user.id,
    now(),
    expires.toISOString(),
  );
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires,
    path: "/",
  });
  return { ok: true };
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    getDb().prepare(`DELETE FROM sessions WHERE id = ?`).run(tokenHash(token));
  }
  cookieStore.delete(SESSION_COOKIE);
}

/** Utilisateur courant. Vérifie la session ET que le compte est toujours actif. */
export async function getCurrentUser(): Promise<Profile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.* FROM sessions s JOIN profiles p ON p.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ? AND p.active = 1`,
    )
    .get(tokenHash(token), now()) as Profile | undefined;
  return row ?? null;
}

export async function requireUser(): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) throw new Error("SESSION_EXPIRED");
  return user;
}

export function createUser(input: {
  full_name: string;
  email: string;
  password: string;
  role: Profile["role"];
  phone?: string | null;
  is_demo?: boolean;
}): Profile {
  const db = getDb();
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, phone, role, active, available_for_assignment, password_hash, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?)`,
  ).run(id, input.full_name, input.email.trim().toLowerCase(), input.phone ?? null, input.role, hashPassword(input.password), input.is_demo ? 1 : 0, ts, ts);
  return db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(id) as Profile;
}
