import type Database from "better-sqlite3";
import { newId } from "../id";
import { now } from "../db";
import { canEditLead, hasCapability, PERMISSION_DENIED } from "@/domain/permissions";
import type { LeadNote, Profile } from "@/domain/types";
import { getLead, type Result } from "./leads";
import { logActivity, notify } from "./activity";

export function addNote(
  db: Database.Database,
  user: Profile,
  leadId: string,
  content: string,
  mentionedUserId?: string | null,
): Result<LeadNote> {
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!hasCapability(user.role, "notes.add") || !canEditLead(user, lead)) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  if (!content.trim()) return { ok: false, error: "La note ne peut pas être vide." };
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO lead_notes (id, lead_id, content, pinned, mentioned_user_id, created_by, created_at, updated_at)
     VALUES (?, ?, ?, 0, ?, ?, ?, ?)`,
  ).run(id, leadId, content.trim(), mentionedUserId ?? null, user.id, ts, ts);
  logActivity(db, { leadId, type: "note_added", title: "Note ajoutée", userId: user.id });
  if (mentionedUserId && mentionedUserId !== user.id) {
    notify(db, {
      userId: mentionedUserId, type: "mentioned", title: "Vous avez été mentionné dans une note",
      message: `${lead.display_name} : ${content.trim().slice(0, 80)}`, leadId,
    });
  }
  return { ok: true, data: db.prepare(`SELECT * FROM lead_notes WHERE id = ?`).get(id) as LeadNote };
}

export function editNote(db: Database.Database, user: Profile, noteId: string, content: string): Result<LeadNote> {
  const note = db.prepare(`SELECT * FROM lead_notes WHERE id = ? AND deleted_at IS NULL`).get(noteId) as LeadNote | undefined;
  if (!note) return { ok: false, error: "Note introuvable." };
  if (user.role !== "admin" && note.created_by !== user.id) return { ok: false, error: PERMISSION_DENIED };
  if (!content.trim()) return { ok: false, error: "La note ne peut pas être vide." };
  const ts = now();
  db.prepare(`UPDATE lead_notes SET content = ?, edited_at = ?, updated_at = ? WHERE id = ?`).run(content.trim(), ts, ts, noteId);
  logActivity(db, { leadId: note.lead_id, type: "note_edited", title: "Note modifiée", userId: user.id, bumpActivity: false });
  return { ok: true, data: db.prepare(`SELECT * FROM lead_notes WHERE id = ?`).get(noteId) as LeadNote };
}

export function deleteNote(db: Database.Database, user: Profile, noteId: string): Result {
  const note = db.prepare(`SELECT * FROM lead_notes WHERE id = ? AND deleted_at IS NULL`).get(noteId) as LeadNote | undefined;
  if (!note) return { ok: false, error: "Note introuvable." };
  if (user.role !== "admin" && note.created_by !== user.id) return { ok: false, error: PERMISSION_DENIED };
  const ts = now();
  // Suppression douce : la trace reste dans l'historique.
  db.prepare(`UPDATE lead_notes SET deleted_at = ?, updated_at = ? WHERE id = ?`).run(ts, ts, noteId);
  logActivity(db, { leadId: note.lead_id, type: "note_deleted", title: "Note supprimée", userId: user.id, bumpActivity: false });
  return { ok: true, data: undefined };
}

export function togglePin(db: Database.Database, user: Profile, noteId: string): Result<LeadNote> {
  const note = db.prepare(`SELECT * FROM lead_notes WHERE id = ? AND deleted_at IS NULL`).get(noteId) as LeadNote | undefined;
  if (!note) return { ok: false, error: "Note introuvable." };
  const lead = getLead(db, note.lead_id);
  if (!lead || !hasCapability(user.role, "notes.add") || !canEditLead(user, lead)) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  db.prepare(`UPDATE lead_notes SET pinned = ?, updated_at = ? WHERE id = ?`).run(note.pinned ? 0 : 1, now(), noteId);
  return { ok: true, data: db.prepare(`SELECT * FROM lead_notes WHERE id = ?`).get(noteId) as LeadNote };
}

export function notesForLead(db: Database.Database, leadId: string): LeadNote[] {
  return db
    .prepare(`SELECT * FROM lead_notes WHERE lead_id = ? AND deleted_at IS NULL ORDER BY pinned DESC, created_at DESC`)
    .all(leadId) as LeadNote[];
}
