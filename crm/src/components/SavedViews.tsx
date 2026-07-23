"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteViewAction, saveViewAction } from "@/app/actions";

export function SavedViews({
  views,
  currentQuery,
}: {
  views: { id: string; name: string; filters: string }[];
  currentQuery: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs text-muted hover:text-ink"
      >
        Mes vues ({views.length})
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 w-64 rounded-card border border-border bg-surface-2 p-3 shadow-lg">
          {views.length > 0 && (
            <ul className="mb-3 space-y-1">
              {views.map((v) => (
                <li key={v.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => { setOpen(false); router.push(`/leads${v.filters}`); }}
                    className="flex-1 truncate rounded px-2 py-1.5 text-left text-sm hover:bg-surface-3"
                  >
                    {v.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Supprimer la vue ${v.name}`}
                    onClick={() => startTransition(async () => { await deleteViewAction(v.id); router.refresh(); })}
                    className="rounded px-2 py-1 text-xs text-faint hover:text-red"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              startTransition(async () => {
                const r = await saveViewAction(name, currentQuery);
                if (!r.ok) setError(r.error);
                else { setName(""); router.refresh(); }
              });
            }}
            className="flex gap-1"
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nom de la vue actuelle"
              className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm outline-none focus:border-gold"
            />
            <button type="submit" disabled={pending} className="rounded-lg bg-gold px-2 py-1.5 text-xs font-semibold text-black">
              Enregistrer
            </button>
          </form>
          {error && <p className="mt-1 text-xs text-red">{error}</p>}
        </div>
      )}
    </div>
  );
}
