"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addNoteAction, deleteNoteAction, editNoteAction, togglePinNoteAction } from "@/app/actions";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";
import { formatDateTime } from "@/lib/ui-helpers";

interface NoteView {
  id: string;
  content: string;
  pinned: boolean;
  author: string;
  createdBy: string;
  createdAt: string;
  edited: boolean;
  mentioned: string | null;
}

export function NotesSection({
  leadId, notes, editable, selfId, isAdmin, team,
}: {
  leadId: string;
  notes: NoteView[];
  editable: boolean;
  selfId: string;
  isAdmin: boolean;
  team: { id: string; name: string }[];
}) {
  const [content, setContent] = useState("");
  const [mention, setMention] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) { setError(r.error ?? "Erreur."); return; }
      setContent(""); setMention(""); setEditing(null); setConfirmDelete(null);
      router.refresh();
    });
  };

  return (
    <div className="rounded-card border border-border bg-surface p-4">
      {notes.length === 0 && <p className="mb-3 text-sm text-muted">Aucune note pour le moment.</p>}
      <ul className="space-y-3">
        {notes.map((n) => (
          <li key={n.id} className={`rounded-lg border p-3 text-sm ${n.pinned ? "border-gold/40 bg-gold/5" : "border-border bg-surface-2"}`}>
            <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted">
              <span>
                {n.pinned && <span className="mr-1 text-gold">📌</span>}
                <span className="font-medium text-ink">{n.author}</span> · {formatDateTime(n.createdAt)}
                {n.edited && <span className="text-faint"> (modifiée)</span>}
                {n.mentioned && <span className="text-gold"> @ {n.mentioned}</span>}
              </span>
              {editable && (
                <span className="flex shrink-0 gap-2">
                  <button type="button" className="hover:text-gold" onClick={() => run(() => togglePinNoteAction(n.id))}>
                    {n.pinned ? "Désépingler" : "Épingler"}
                  </button>
                  {(isAdmin || n.createdBy === selfId) && (
                    <>
                      <button type="button" className="hover:text-ink" onClick={() => { setEditing(n.id); setEditContent(n.content); }}>
                        Modifier
                      </button>
                      <button type="button" className="hover:text-red" onClick={() => setConfirmDelete(n.id)}>
                        Supprimer
                      </button>
                    </>
                  )}
                </span>
              )}
            </div>
            {editing === n.id ? (
              <div>
                <textarea rows={3} value={editContent} onChange={(e) => setEditContent(e.target.value)} className={inputCls} />
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={pending} className={btnPrimary} onClick={() => run(() => editNoteAction(n.id, editContent))}>
                    Enregistrer
                  </button>
                  <button type="button" className={btnSecondary} onClick={() => setEditing(null)}>Annuler</button>
                </div>
              </div>
            ) : (
              <p className="whitespace-pre-wrap">{n.content}</p>
            )}
            {confirmDelete === n.id && (
              <div className="mt-2 rounded-lg border border-red/30 bg-red/10 p-2 text-xs">
                <p className="mb-2 text-red">Supprimer cette note ? La trace de suppression restera dans l&apos;historique.</p>
                <div className="flex gap-2">
                  <button type="button" disabled={pending} className="rounded bg-red px-3 py-1.5 font-semibold text-white" onClick={() => run(() => deleteNoteAction(n.id))}>
                    Supprimer
                  </button>
                  <button type="button" className={btnSecondary} onClick={() => setConfirmDelete(null)}>Annuler</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      {editable && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => addNoteAction(leadId, content, mention || undefined));
          }}
        >
          <label htmlFor="new-note" className={labelCls}>Ajouter une note interne</label>
          <textarea id="new-note" rows={2} value={content} onChange={(e) => setContent(e.target.value)} className={inputCls} placeholder="Visible uniquement par l'équipe" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select value={mention} onChange={(e) => setMention(e.target.value)} className="rounded-lg border border-border bg-surface-2 px-2 py-2 text-sm" aria-label="Mentionner un collègue">
              <option value="">Mentionner (facultatif)</option>
              {team.map((m) => <option key={m.id} value={m.id}>@ {m.name}</option>)}
            </select>
            <button type="submit" disabled={pending || !content.trim()} className={btnPrimary}>Ajouter</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red">{error}</p>}
    </div>
  );
}
