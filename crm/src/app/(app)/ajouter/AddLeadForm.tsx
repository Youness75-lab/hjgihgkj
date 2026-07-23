"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createLeadAction } from "@/app/actions";
import { CONTACT_TYPES, SOURCES } from "@/domain/constants";
import { COUNTRY_CODES } from "@/domain/phone";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";

const DRAFT_KEY = "crm_draft_new_lead";

interface FormState {
  display_name: string;
  company_name: string;
  country_code: string;
  whatsapp_number: string;
  email: string;
  source: string;
  campaign: string;
  contact_type: string;
  assigned_to: string;
  auto_assign: boolean;
  initial_note: string;
}

const EMPTY: FormState = {
  display_name: "", company_name: "", country_code: "+212", whatsapp_number: "",
  email: "", source: "Meta Ads", campaign: "", contact_type: "Agent immobilier",
  assigned_to: "", auto_assign: false, initial_note: "",
};

export function AddLeadForm({
  team, isAdmin, selfId,
}: {
  team: { id: string; name: string; load: number }[];
  isAdmin: boolean;
  selfId: string;
}) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ id: string; name: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  // Brouillon temporaire : jamais perdu si l'utilisateur quitte la page.
  // La lecture différée après hydratation est volontaire (localStorage indisponible côté serveur).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setForm({ ...EMPTY, ...JSON.parse(saved) });
    } catch { /* brouillon illisible : on repart de zéro */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(form)); } catch { /* stockage plein */ }
  }, [form]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = (force = false) => {
    setError(null);
    setDuplicate(null);
    startTransition(async () => {
      const r = await createLeadAction({
        ...form,
        assigned_to: isAdmin ? form.assigned_to || null : form.assigned_to === selfId ? selfId : null,
        force,
      });
      if (!r.ok) {
        if (r.duplicateId) setDuplicate({ id: r.duplicateId, name: r.duplicateName ?? "Lead existant" });
        setError(r.error);
        return;
      }
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignoré */ }
      router.push(`/leads/${r.data!.id}`);
    });
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit(false); }}
      className="max-w-lg space-y-4"
    >
      <div>
        <label htmlFor="display_name" className={labelCls}>Nom ou raison sociale *</label>
        <input id="display_name" required value={form.display_name} onChange={(e) => set("display_name", e.target.value)} className={inputCls} />
      </div>
      <div className="grid grid-cols-[7.5rem_1fr] gap-2">
        <div>
          <label htmlFor="country_code" className={labelCls}>Indicatif</label>
          <select id="country_code" value={form.country_code} onChange={(e) => set("country_code", e.target.value)} className={inputCls}>
            {COUNTRY_CODES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="whatsapp_number" className={labelCls}>Numéro WhatsApp *</label>
          <input id="whatsapp_number" required inputMode="tel" value={form.whatsapp_number} onChange={(e) => set("whatsapp_number", e.target.value)} placeholder="06 12 34 56 78" className={inputCls} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="source" className={labelCls}>Source *</label>
          <select id="source" value={form.source} onChange={(e) => set("source", e.target.value)} className={inputCls}>
            {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="campaign" className={labelCls}>Campagne</label>
          <input id="campaign" value={form.campaign} onChange={(e) => set("campaign", e.target.value)} placeholder="Nom de la publicité" className={inputCls} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="contact_type" className={labelCls}>Type de contact *</label>
          <select id="contact_type" value={form.contact_type} onChange={(e) => set("contact_type", e.target.value)} className={inputCls}>
            {CONTACT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="company_name" className={labelCls}>Entreprise</label>
          <input id="company_name" value={form.company_name} onChange={(e) => set("company_name", e.target.value)} className={inputCls} />
        </div>
      </div>
      <div>
        <label htmlFor="email" className={labelCls}>E-mail (facultatif)</label>
        <input id="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className={inputCls} />
      </div>
      <div>
        <label htmlFor="assigned_to" className={labelCls}>Responsable</label>
        {isAdmin ? (
          <select id="assigned_to" value={form.assigned_to} onChange={(e) => set("assigned_to", e.target.value)} className={inputCls}>
            <option value="">À attribuer plus tard</option>
            {team.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.load} leads actifs)</option>)}
          </select>
        ) : (
          <select id="assigned_to" value={form.assigned_to} onChange={(e) => set("assigned_to", e.target.value)} className={inputCls}>
            <option value="">À attribuer plus tard</option>
            <option value={selfId}>Me l&apos;attribuer</option>
          </select>
        )}
        {isAdmin && !form.assigned_to && (
          <label className="mt-2 flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={form.auto_assign} onChange={(e) => set("auto_assign", e.target.checked)} className="h-4 w-4" />
            Attribution automatique (round-robin)
          </label>
        )}
      </div>
      <div>
        <label htmlFor="initial_note" className={labelCls}>Note initiale</label>
        <textarea id="initial_note" rows={2} value={form.initial_note} onChange={(e) => set("initial_note", e.target.value)} className={inputCls} />
      </div>

      {duplicate ? (
        <div role="alert" className="rounded-card border border-orange/40 bg-orange/10 p-3 text-sm">
          <p className="font-medium text-orange">Ce numéro existe déjà dans le CRM.</p>
          <p className="mt-1 text-muted">Lead existant : <span className="text-ink">{duplicate.name}</span></p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/leads/${duplicate.id}`} className={btnPrimary}>Voir le lead existant</Link>
            <button type="button" disabled={pending} onClick={() => submit(true)} className={btnSecondary}>
              Créer quand même
            </button>
          </div>
        </div>
      ) : (
        error && <p role="alert" className="rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-sm text-red">{error}</p>
      )}

      <div className="sticky bottom-20 pt-2 md:static">
        <button type="submit" disabled={pending} className={`${btnPrimary} w-full py-3`}>
          {pending ? "Création…" : "Créer le lead"}
        </button>
      </div>
    </form>
  );
}
