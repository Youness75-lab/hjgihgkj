"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveQuickReplyAction } from "@/app/actions";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";

interface Reply { id: string; title: string; category: string; content: string; active: boolean }

export function QuickRepliesManager({ replies, isAdmin }: { replies: Reply[]; isAdmin: boolean }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [editing, setEditing] = useState<Reply | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const save = (r: { id?: string; title: string; category: string; content: string; active?: boolean }) => {
    setError(null);
    startTransition(async () => {
      const res = await saveQuickReplyAction(r);
      if (!res.ok) { setError(res.error); return; }
      setEditing(null); setCreating(false);
      router.refresh();
    });
  };

  const categories = [...new Set(replies.map((r) => r.category))];

  return (
    <div className="space-y-5">
      {categories.map((cat) => (
        <section key={cat}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{cat}</h2>
          <div className="space-y-2">
            {replies.filter((r) => r.category === cat).map((r) => (
              <div key={r.id} className={`rounded-card border border-border bg-surface p-3 ${r.active ? "" : "opacity-50"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{r.title}{!r.active && " (désactivée)"}</p>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs"
                      onClick={() => { navigator.clipboard?.writeText(r.content); setCopied(r.id); }}
                    >
                      {copied === r.id ? "Copié ✓" : "Copier"}
                    </button>
                    {isAdmin && (
                      <button type="button" className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs" onClick={() => setEditing(r)}>
                        Modifier
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{r.content}</p>
              </div>
            ))}
          </div>
        </section>
      ))}

      {isAdmin && !creating && !editing && (
        <button type="button" className={btnPrimary} onClick={() => setCreating(true)}>+ Nouveau modèle</button>
      )}

      {(editing || creating) && (
        <ReplyForm
          initial={editing ?? { id: undefined, title: "", category: "Premier contact", content: "", active: true }}
          pending={pending}
          error={error}
          onCancel={() => { setEditing(null); setCreating(false); }}
          onSave={save}
        />
      )}
    </div>
  );
}

function ReplyForm({
  initial, pending, error, onCancel, onSave,
}: {
  initial: { id?: string; title: string; category: string; content: string; active: boolean };
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (r: { id?: string; title: string; category: string; content: string; active?: boolean }) => void;
}) {
  const [form, setForm] = useState(initial);
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSave(form); }}
      className="rounded-card border border-border bg-surface p-4"
    >
      <p className="mb-3 text-sm font-medium">{form.id ? "Modifier le modèle" : "Nouveau modèle"}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label htmlFor="qr-title" className={labelCls}>Titre</label>
          <input id="qr-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label htmlFor="qr-cat" className={labelCls}>Catégorie</label>
          <input id="qr-cat" required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls} />
        </div>
      </div>
      <div className="mt-3">
        <label htmlFor="qr-content" className={labelCls}>Message</label>
        <textarea id="qr-content" required rows={5} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className={inputCls} />
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4" />
        Modèle actif
      </label>
      {error && <p className="mt-2 text-sm text-red">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={pending} className={btnPrimary}>Enregistrer</button>
        <button type="button" className={btnSecondary} onClick={onCancel}>Annuler</button>
      </div>
    </form>
  );
}
