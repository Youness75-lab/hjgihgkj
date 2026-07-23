"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { LeadStatus } from "@/domain/types";
import {
  GOALS, LANGUAGES, PLATFORMS, PROJECT_STATUSES, PROPERTY_TYPES, RECOMMENDATIONS,
} from "@/domain/constants";
import {
  changeStatusAction, completeQualificationAction, saveQualificationStepAction,
} from "@/app/actions";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";

type Tri = number | null | undefined;

interface WizardData {
  contact_role: string;
  represents_company: Tri;
  is_decision_maker: Tri;
  other_decision_makers: string;
  need_matches_service: Tri;
  location_confirmable: Tri;
  project_appears_real: Tri;
  deadline_is_reasonable: Tri;
  premium_service_understood: Tri;
  information_complete: Tri;
  needs_more_info: Tri;
  recommendation: string;
  property_type: string;
  city: string;
  area: string;
  project_status: string;
  is_marketed: Tri;
  number_of_properties: number | null;
  has_exact_pin: Tri;
  distribution_channels: string[];
  primary_goal: string;
  has_photos: Tri;
  has_videos: Tri;
  has_plans: Tri;
  has_3d_renders: Tri;
  wants_3d: Tri;
  preferred_language: string;
  desired_deadline: string;
}

const STEPS = ["Le contact", "Le projet", "Le besoin", "Évaluation"];

function YesNo({ label, value, onChange }: { label: string; value: Tri; onChange: (v: number | null) => void }) {
  return (
    <div>
      <p className={labelCls}>{label}</p>
      <div className="flex gap-2" role="group" aria-label={label}>
        {[{ v: 1, l: "Oui" }, { v: 0, l: "Non" }].map(({ v, l }) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(value === v ? null : v)}
            className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
              value === v
                ? v === 1 ? "border-green/50 bg-green/15 text-green" : "border-red/50 bg-red/10 text-red"
                : "border-border bg-surface-2 text-muted hover:text-ink"
            }`}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

export function QualificationWizard({
  leadId, companyName, status, initialStep, completed, initial,
}: {
  leadId: string;
  leadName: string;
  companyName: string | null;
  status: LeadStatus;
  initialStep: number;
  completed: boolean;
  initial: WizardData;
}) {
  const draftKey = `crm_draft_qualification_${leadId}`;
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 1), 4));
  const [data, setData] = useState<WizardData>(initial);
  const [company, setCompany] = useState(companyName ?? "");
  const [score, setScore] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const dirty = useRef(false);

  // Brouillon local : si la connexion est interrompue, rien n'est perdu.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<WizardData>;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setData((d) => ({ ...d, ...parsed }));
      }
    } catch { /* brouillon illisible */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!dirty.current) return;
    try { localStorage.setItem(draftKey, JSON.stringify(data)); } catch { /* stockage indisponible */ }
  }, [data, draftKey]);

  const set = <K extends keyof WizardData>(key: K, value: WizardData[K]) => {
    dirty.current = true;
    setData((d) => ({ ...d, [key]: value }));
  };

  const save = (nextStep: number, onSaved?: () => void) => {
    setError(null);
    startTransition(async () => {
      const r = await saveQualificationStepAction(leadId, {
        step: nextStep,
        companyName: company || undefined,
        qualification: {
          contact_role: data.contact_role || null,
          represents_company: data.represents_company ?? null,
          is_decision_maker: data.is_decision_maker ?? null,
          other_decision_makers: data.other_decision_makers || null,
          decision_maker_status: data.is_decision_maker === 1 ? "decisionnaire" : data.is_decision_maker === 0 ? "non_decisionnaire" : null,
          need_matches_service: data.need_matches_service ?? null,
          location_confirmable: data.location_confirmable ?? null,
          project_appears_real: data.project_appears_real ?? null,
          deadline_is_reasonable: data.deadline_is_reasonable ?? null,
          premium_service_understood: data.premium_service_understood ?? null,
          information_complete: data.information_complete ?? null,
          needs_more_info: data.needs_more_info ?? null,
          recommendation: data.recommendation || null,
        },
        project: {
          property_type: data.property_type || null,
          city: data.city || null,
          area: data.area || null,
          project_status: data.project_status || null,
          is_marketed: data.is_marketed ?? null,
          number_of_properties: data.number_of_properties,
          has_exact_pin: data.has_exact_pin ?? null,
          distribution_channels: data.distribution_channels.length ? JSON.stringify(data.distribution_channels) : null,
          primary_goal: data.primary_goal || null,
          has_photos: data.has_photos ?? null,
          has_videos: data.has_videos ?? null,
          has_plans: data.has_plans ?? null,
          has_3d_renders: data.has_3d_renders ?? null,
          wants_3d: data.wants_3d ?? null,
          preferred_language: data.preferred_language || null,
          desired_deadline: data.desired_deadline || null,
        },
      });
      if (!r.ok) {
        setError(`${r.error} — Votre brouillon est conservé sur cet appareil.`);
        return;
      }
      setScore(r.data?.score ?? null);
      setMessage("La qualification a été enregistrée.");
      try { localStorage.removeItem(draftKey); } catch { /* ignoré */ }
      dirty.current = false;
      if (onSaved) onSaved();
      else setStep(nextStep);
      router.refresh();
    });
  };

  const finish = (decision: "qualifie" | "non_qualifie" | null) => {
    setError(null);
    startTransition(async () => {
      const saved = await completeQualificationAction(leadId);
      if (!saved.ok) { setError(saved.error); return; }
      if (decision) {
        // La décision reste manuelle : le statut n'est changé que sur clic explicite.
        if (decision === "qualifie" && status === "qualification") {
          const r = await changeStatusAction(leadId, { target: "qualifie" });
          if (!r.ok) { setError(r.error); return; }
        }
      }
      try { localStorage.removeItem(draftKey); } catch { /* ignoré */ }
      router.push(`/leads/${leadId}`);
    });
  };

  const pct = Math.round((step / 4) * 100);

  return (
    <div className="max-w-lg pb-8">
      {/* Barre de progression */}
      <div className="mb-4">
        <div className="mb-1 flex justify-between text-xs text-muted">
          <span>Étape {step} sur 4 — {STEPS[step - 1]}</span>
          <span>{pct} %</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {completed && (
        <p className="mb-4 rounded-lg border border-green/30 bg-green/10 px-3 py-2 text-sm text-green">
          Cette qualification a déjà été terminée. Vous pouvez la revoir ou la mettre à jour.
        </p>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <label htmlFor="crole" className={labelCls}>Quel est votre rôle ?</label>
            <input id="crole" value={data.contact_role} onChange={(e) => set("contact_role", e.target.value)} placeholder="Ex. agent, gérant, architecte…" className={inputCls} />
          </div>
          <YesNo label="Représentez-vous une entreprise ?" value={data.represents_company} onChange={(v) => set("represents_company", v)} />
          {data.represents_company === 1 && (
            <div>
              <label htmlFor="cname" className={labelCls}>Nom de l&apos;entreprise</label>
              <input id="cname" value={company} onChange={(e) => { dirty.current = true; setCompany(e.target.value); }} className={inputCls} />
            </div>
          )}
          <YesNo label="Êtes-vous la personne qui décide ?" value={data.is_decision_maker} onChange={(v) => set("is_decision_maker", v)} />
          <div>
            <label htmlFor="odm" className={labelCls}>Y a-t-il d&apos;autres décideurs ?</label>
            <input id="odm" value={data.other_decision_makers} onChange={(e) => set("other_decision_makers", e.target.value)} placeholder="Ex. associé, direction…" className={inputCls} />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <label htmlFor="ptype" className={labelCls}>Type de bien à promouvoir</label>
            <select id="ptype" value={data.property_type} onChange={(e) => set("property_type", e.target.value)} className={inputCls}>
              <option value="">Choisir…</option>
              {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="city" className={labelCls}>Ville</label>
              <input id="city" value={data.city} onChange={(e) => set("city", e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="area" className={labelCls}>Quartier / zone</label>
              <input id="area" value={data.area} onChange={(e) => set("area", e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label htmlFor="pstatus" className={labelCls}>Le projet est-il déjà construit ?</label>
            <select id="pstatus" value={data.project_status} onChange={(e) => set("project_status", e.target.value)} className={inputCls}>
              <option value="">Choisir…</option>
              {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <YesNo label="Le projet est-il commercialisé actuellement ?" value={data.is_marketed} onChange={(v) => set("is_marketed", v)} />
          <div>
            <label htmlFor="nprops" className={labelCls}>Combien de biens ou projets sont concernés ?</label>
            <input
              id="nprops" type="number" min={1} inputMode="numeric"
              value={data.number_of_properties ?? ""}
              onChange={(e) => set("number_of_properties", e.target.value ? Number(e.target.value) : null)}
              className={inputCls}
            />
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <YesNo label="Avez-vous le pin exact de la localisation ?" value={data.has_exact_pin} onChange={(v) => set("has_exact_pin", v)} />
          <div>
            <p className={labelCls}>Où souhaitez-vous diffuser la vidéo ?</p>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORMS.map((p) => {
                const active = data.distribution_channels.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      set("distribution_channels", active
                        ? data.distribution_channels.filter((x) => x !== p)
                        : [...data.distribution_channels, p])
                    }
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                      active ? "border-gold/50 bg-gold/15 text-gold" : "border-border bg-surface-2 text-muted"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label htmlFor="goal" className={labelCls}>Objectif principal</label>
            <select id="goal" value={data.primary_goal} onChange={(e) => set("primary_goal", e.target.value)} className={inputCls}>
              <option value="">Choisir…</option>
              {GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <YesNo label="Photos disponibles ?" value={data.has_photos} onChange={(v) => set("has_photos", v)} />
            <YesNo label="Vidéos disponibles ?" value={data.has_videos} onChange={(v) => set("has_videos", v)} />
            <YesNo label="Plans disponibles ?" value={data.has_plans} onChange={(v) => set("has_plans", v)} />
            <YesNo label="Rendus 3D disponibles ?" value={data.has_3d_renders} onChange={(v) => set("has_3d_renders", v)} />
          </div>
          <YesNo label="Souhaite une intégration 3D ?" value={data.wants_3d} onChange={(v) => set("wants_3d", v)} />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="lang" className={labelCls}>Langue de la vidéo</label>
              <select id="lang" value={data.preferred_language} onChange={(e) => set("preferred_language", e.target.value)} className={inputCls}>
                <option value="">Choisir…</option>
                {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="deadline" className={labelCls}>Date souhaitée</label>
              <input id="deadline" type="date" value={data.desired_deadline} onChange={(e) => set("desired_deadline", e.target.value)} className={inputCls} />
            </div>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <p className="text-xs text-muted">Évaluation interne — invisible pour le prospect.</p>
          <YesNo label="Le besoin correspond-il au service ?" value={data.need_matches_service} onChange={(v) => set("need_matches_service", v)} />
          <YesNo label="L'emplacement est-il disponible ou confirmable ?" value={data.location_confirmable} onChange={(v) => set("location_confirmable", v)} />
          <YesNo label="Le projet semble-t-il réel ?" value={data.project_appears_real} onChange={(v) => set("project_appears_real", v)} />
          <YesNo label="Le délai est-il raisonnable ?" value={data.deadline_is_reasonable} onChange={(v) => set("deadline_is_reasonable", v)} />
          <YesNo label="Le prospect comprend-il la nature premium du service ?" value={data.premium_service_understood} onChange={(v) => set("premium_service_understood", v)} />
          <YesNo label="Les informations sont-elles suffisantes ?" value={data.information_complete} onChange={(v) => set("information_complete", v)} />
          <YesNo label="Faut-il demander des informations supplémentaires ?" value={data.needs_more_info} onChange={(v) => set("needs_more_info", v)} />
          <div>
            <label htmlFor="reco" className={labelCls}>Recommandation finale</label>
            <select id="reco" value={data.recommendation} onChange={(e) => set("recommendation", e.target.value)} className={inputCls}>
              <option value="">Choisir…</option>
              {RECOMMENDATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          {score !== null && (
            <p className="rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-sm">
              Score indicatif actuel : <span className="font-semibold text-gold">{score}/100</span> — la décision finale vous appartient.
            </p>
          )}
        </div>
      )}

      {message && <p className="mt-4 rounded-lg border border-green/30 bg-green/10 px-3 py-2 text-sm text-green">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-sm text-red">{error}</p>}

      {/* Navigation */}
      <div className="mt-6 flex flex-wrap gap-2">
        {step > 1 && (
          <button type="button" className={btnSecondary} disabled={pending} onClick={() => save(step - 1)}>
            ← Précédent
          </button>
        )}
        {step < 4 && (
          <button type="button" className={btnPrimary} disabled={pending} onClick={() => save(step + 1)}>
            {pending ? "Enregistrement…" : "Enregistrer et continuer →"}
          </button>
        )}
        {step === 4 && (
          <>
            <button type="button" className={btnSecondary} disabled={pending} onClick={() => save(4)}>
              Enregistrer le brouillon
            </button>
            <button
              type="button"
              className={btnPrimary}
              disabled={pending || !data.recommendation}
              onClick={() => save(4, () => finish(data.recommendation === "Non qualifié" ? null : "qualifie"))}
            >
              Terminer la qualification
            </button>
          </>
        )}
      </div>
      {step === 4 && !data.recommendation && (
        <p className="mt-2 text-xs text-muted">Une recommandation finale est obligatoire pour terminer.</p>
      )}
    </div>
  );
}
