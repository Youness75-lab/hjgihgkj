import type { Lead, LeadQualification, LeadStatus } from "./types";
import { STATUS_LABELS } from "./constants";

/** Transitions autorisées du pipeline (hors forçage administrateur). */
const TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  nouveau: ["a_attribuer", "premier_contact", "non_qualifie", "perdu", "archive"],
  a_attribuer: ["premier_contact", "non_qualifie", "perdu", "archive"],
  premier_contact: ["contacte", "a_relancer", "non_qualifie", "perdu", "archive"],
  contacte: ["qualification", "a_relancer", "non_qualifie", "perdu", "archive"],
  qualification: ["qualifie", "a_relancer", "non_qualifie", "perdu", "archive"],
  qualifie: ["pret_guide", "a_relancer", "qualification", "non_qualifie", "perdu", "archive"],
  pret_guide: ["qualifie", "perdu", "archive"],
  a_relancer: ["contacte", "qualification", "premier_contact", "non_qualifie", "perdu", "archive"],
  non_qualifie: ["a_relancer", "qualification", "archive"],
  perdu: ["a_relancer", "archive"],
  archive: [], // restauration gérée séparément (admin)
};

export interface TransitionContext {
  /** Un premier message / contact a-t-il été enregistré dans l'historique ? */
  hasContactActivity?: boolean;
  /** Qualification associée au lead, si commencée. */
  qualification?: LeadQualification | null;
  /** Champs projet minimaux (ville, type de bien, pin) remplis ? */
  hasMinimalProjectInfo?: boolean;
  /** Motif fourni pour non_qualifie / perdu. */
  reason?: string | null;
  /** Commentaire fourni (obligatoire si motif = Autre). */
  reasonComment?: string | null;
  /** Date de relance fournie pour a_relancer. */
  followUpDate?: string | null;
  /** Le lead a-t-il (ou va-t-il recevoir) un responsable ? */
  hasOwner?: boolean;
}

export interface TransitionResult {
  ok: boolean;
  /** Message d'erreur clair en français si refusé. */
  error?: string;
}

export function isQualificationComplete(q: LeadQualification | null | undefined): boolean {
  if (!q) return false;
  return Boolean(q.completed_at && q.recommendation);
}

/**
 * Vérifie qu'une transition est cohérente. Retourne un message clair sinon.
 * Le forçage admin est géré par l'appelant (avec justification obligatoire).
 */
export function canTransition(
  lead: Pick<Lead, "status" | "assigned_to">,
  target: LeadStatus,
  ctx: TransitionContext = {},
): TransitionResult {
  const from = lead.status;
  if (from === target) return { ok: false, error: "Le lead est déjà dans ce statut." };
  if (!TRANSITIONS[from]?.includes(target)) {
    return {
      ok: false,
      error: `Passage impossible de « ${STATUS_LABELS[from]} » vers « ${STATUS_LABELS[target]} ».`,
    };
  }

  const willHaveOwner = ctx.hasOwner ?? Boolean(lead.assigned_to);

  switch (target) {
    case "premier_contact":
      if (!willHaveOwner) return { ok: false, error: "Un lead actif doit avoir un responsable. Attribuez d'abord le lead." };
      break;
    case "contacte":
      if (!ctx.hasContactActivity) {
        return { ok: false, error: "Aucune activité de contact enregistrée. Marquez d'abord le premier message comme envoyé." };
      }
      break;
    case "qualifie": {
      if (!willHaveOwner) return { ok: false, error: "Un lead actif doit avoir un responsable." };
      if (!ctx.qualification?.recommendation) {
        return { ok: false, error: "La qualification doit être remplie avant de qualifier ce lead (recommandation manquante)." };
      }
      break;
    }
    case "pret_guide": {
      if (!isQualificationComplete(ctx.qualification)) {
        return { ok: false, error: "La qualification doit être terminée et validée avant le passage vers « Prêt pour le guide »." };
      }
      if (!ctx.hasMinimalProjectInfo) {
        return { ok: false, error: "Informations obligatoires manquantes : ville, type de bien et statut du pin sont requis." };
      }
      break;
    }
    case "a_relancer":
      if (!ctx.followUpDate) return { ok: false, error: "Une date de relance est obligatoire." };
      break;
    case "non_qualifie":
      if (!ctx.reason) return { ok: false, error: "Un motif de non-qualification est obligatoire." };
      if (ctx.reason === "Autre" && !ctx.reasonComment?.trim()) {
        return { ok: false, error: "Un commentaire est obligatoire lorsque le motif est « Autre »." };
      }
      break;
    case "perdu":
      if (!ctx.reason) return { ok: false, error: "Un motif est obligatoire pour marquer un lead comme perdu." };
      if (ctx.reason === "Autre" && !ctx.reasonComment?.trim()) {
        return { ok: false, error: "Un commentaire est obligatoire lorsque le motif est « Autre »." };
      }
      break;
  }
  return { ok: true };
}

export function allowedTargets(status: LeadStatus): LeadStatus[] {
  return TRANSITIONS[status] ?? [];
}
