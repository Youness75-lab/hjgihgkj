import type Database from "better-sqlite3";
import { newId } from "../id";
import { now } from "../db";

export function logActivity(
  db: Database.Database,
  input: {
    leadId: string;
    type: string;
    title: string;
    description?: string | null;
    oldValue?: string | null;
    newValue?: string | null;
    userId?: string | null;
    bumpActivity?: boolean; // met à jour last_activity_at (défaut : oui)
  },
): void {
  const ts = now();
  db.prepare(
    `INSERT INTO lead_activities (id, lead_id, activity_type, title, description, old_value, new_value, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId(),
    input.leadId,
    input.type,
    input.title,
    input.description ?? null,
    input.oldValue ?? null,
    input.newValue ?? null,
    input.userId ?? null,
    ts,
  );
  if (input.bumpActivity !== false) {
    db.prepare(`UPDATE leads SET last_activity_at = ?, updated_at = ? WHERE id = ?`).run(ts, ts, input.leadId);
  }
}

export function notify(
  db: Database.Database,
  input: { userId: string; type: string; title: string; message?: string | null; leadId?: string | null },
): void {
  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, message, lead_id, read_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
  ).run(newId(), input.userId, input.type, input.title, input.message ?? null, input.leadId ?? null, now());
}
