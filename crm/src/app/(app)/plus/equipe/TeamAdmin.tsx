"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/domain/types";
import { createTeamMemberAction, updateTeamMemberAction } from "@/app/actions";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";

export function TeamAdmin({
  member, createForm,
}: {
  member?: { id: string; active: boolean; available: boolean; role: Role };
  createForm?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "sales" as Role });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) { setError(r.error ?? "Erreur."); return; }
      setOpen(false);
      setForm({ full_name: "", email: "", password: "", role: "sales" });
      router.refresh();
    });
  };

  if (member) {
    return (
      <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3 text-xs">
        <button
          type="button" disabled={pending}
          className={btnSecondary}
          onClick={() => run(() => updateTeamMemberAction(member.id, { available_for_assignment: !member.available }))}
        >
          {member.available ? "Marquer absent" : "Marquer disponible"}
        </button>
        <button
          type="button" disabled={pending}
          className={member.active ? "rounded-lg border border-red/40 bg-red/10 px-4 py-2.5 text-sm text-red" : btnSecondary}
          onClick={() => run(() => updateTeamMemberAction(member.id, { active: !member.active }))}
        >
          {member.active ? "Désactiver le compte" : "Réactiver le compte"}
        </button>
        <select
          aria-label="Changer le rôle"
          value={member.role}
          disabled={pending}
          onChange={(e) => run(() => updateTeamMemberAction(member.id, { role: e.target.value as Role }))}
          className="rounded-lg border border-border bg-surface-2 px-2 py-2 text-sm"
        >
          <option value="admin">Administrateur</option>
          <option value="sales">Commercial</option>
          <option value="viewer">Observateur</option>
        </select>
        {error && <p className="w-full text-red">{error}</p>}
      </div>
    );
  }

  if (!createForm) return null;

  return (
    <div className="mt-4">
      {!open ? (
        <button type="button" className={btnPrimary} onClick={() => setOpen(true)}>
          + Ajouter un membre
        </button>
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); run(() => createTeamMemberAction(form)); }}
          className="rounded-card border border-border bg-surface p-4"
        >
          <p className="mb-3 text-sm font-medium">Nouveau membre</p>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="nm-name" className={labelCls}>Nom complet</label>
              <input id="nm-name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label htmlFor="nm-email" className={labelCls}>E-mail</label>
              <input id="nm-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label htmlFor="nm-pass" className={labelCls}>Mot de passe (8 caractères min.)</label>
              <input id="nm-pass" type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label htmlFor="nm-role" className={labelCls}>Rôle</label>
              <select id="nm-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className={inputCls}>
                <option value="sales">Commercial</option>
                <option value="viewer">Observateur</option>
                <option value="admin">Administrateur</option>
              </select>
            </div>
          </div>
          {error && <p className="mt-2 text-sm text-red">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button type="submit" disabled={pending} className={btnPrimary}>Créer le compte</button>
            <button type="button" className={btnSecondary} onClick={() => setOpen(false)}>Annuler</button>
          </div>
        </form>
      )}
    </div>
  );
}
