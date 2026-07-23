import type Database from "better-sqlite3";
import { newId } from "../id";
import { now } from "../db";
import { hasCapability, PERMISSION_DENIED } from "@/domain/permissions";
import { DEFAULT_QUICK_REPLIES } from "@/domain/constants";
import type { Profile, QuickReply } from "@/domain/types";
import type { Result } from "./leads";

export function listQuickReplies(db: Database.Database, opts: { includeInactive?: boolean } = {}): QuickReply[] {
  seedDefaultsIfEmpty(db);
  const filter = opts.includeInactive ? "" : "WHERE active = 1";
  return db.prepare(`SELECT * FROM quick_replies ${filter} ORDER BY sort_order, created_at`).all() as QuickReply[];
}

export function seedDefaultsIfEmpty(db: Database.Database): void {
  const count = (db.prepare(`SELECT COUNT(*) AS n FROM quick_replies`).get() as { n: number }).n;
  if (count > 0) return;
  const ts = now();
  const insert = db.prepare(
    `INSERT INTO quick_replies (id, title, category, content, active, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
  );
  DEFAULT_QUICK_REPLIES.forEach((r, i) => insert.run(newId(), r.title, r.category, r.content, i, ts, ts));
}

export function saveQuickReply(
  db: Database.Database,
  user: Profile,
  input: { id?: string; title: string; category: string; content: string; active?: boolean },
): Result<QuickReply> {
  if (!hasCapability(user.role, "quick_replies.manage")) return { ok: false, error: PERMISSION_DENIED };
  if (!input.title.trim() || !input.content.trim()) return { ok: false, error: "Titre et contenu sont obligatoires." };
  const ts = now();
  if (input.id) {
    db.prepare(`UPDATE quick_replies SET title = ?, category = ?, content = ?, active = ?, updated_at = ? WHERE id = ?`)
      .run(input.title.trim(), input.category, input.content, input.active === false ? 0 : 1, ts, input.id);
    return { ok: true, data: db.prepare(`SELECT * FROM quick_replies WHERE id = ?`).get(input.id) as QuickReply };
  }
  const id = newId();
  db.prepare(
    `INSERT INTO quick_replies (id, title, category, content, active, sort_order, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, 99, ?, ?, ?)`,
  ).run(id, input.title.trim(), input.category, input.content, user.id, ts, ts);
  return { ok: true, data: db.prepare(`SELECT * FROM quick_replies WHERE id = ?`).get(id) as QuickReply };
}
