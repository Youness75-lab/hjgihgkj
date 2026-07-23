import type { LeadProjectDetails, LeadQualification } from "./types";
import { QUALIFICATION_LEVELS } from "./constants";

export interface ScoreCriterion {
  key: string;
  label: string;
  met: boolean | null; // null = information manquante
  points: number;
}

export interface ScoreResult {
  score: number; // 0–100
  level: keyof typeof QUALIFICATION_LEVELS;
  levelLabel: string;
  criteria: ScoreCriterion[];
  positives: string[];
  missing: string[];
  risks: string[];
}

const yes = (v: number | null | undefined): boolean | null => (v == null ? null : v === 1);

/**
 * Score indicatif et transparent. Il ne prend jamais la décision :
 * un membre autorisé confirme toujours manuellement la qualification.
 */
export function computeScore(
  q: Partial<LeadQualification> | null,
  p: Partial<LeadProjectDetails> | null,
): ScoreResult {
  const criteria: ScoreCriterion[] = [
    { key: "pin", label: "Pin disponible ou confirmable", met: pinMet(q, p), points: 15 },
    { key: "type", label: "Type de projet compatible", met: p?.property_type ? p.property_type !== "Autre" : null, points: 10 },
    { key: "besoin", label: "Besoin clairement exprimé", met: yes(q?.need_matches_service ?? null), points: 15 },
    { key: "decideur", label: "Décisionnaire identifié", met: yes(q?.is_decision_maker ?? null), points: 15 },
    { key: "delai", label: "Délai défini et raisonnable", met: deadlineMet(q, p), points: 10 },
    { key: "supports", label: "Supports disponibles (photos, vidéos, plans)", met: supportsMet(p), points: 5 },
    { key: "objectif", label: "Objectif commercial clair", met: p?.primary_goal ? true : null, points: 10 },
    { key: "premium", label: "Intérêt pour une prestation premium", met: yes(q?.premium_service_understood ?? null), points: 10 },
    { key: "infos", label: "Informations suffisantes", met: yes(q?.information_complete ?? null), points: 10 },
  ];

  const earned = criteria.reduce((sum, c) => sum + (c.met === true ? c.points : 0), 0);
  const total = criteria.reduce((sum, c) => sum + c.points, 0);
  const score = Math.round((earned / total) * 100);

  const level =
    score >= 80 ? "priorite_elevee" : score >= 60 ? "qualifie" : score >= 35 ? "a_approfondir" : "faible_priorite";

  const risks: string[] = [];
  if (yes(q?.project_appears_real ?? null) === false) risks.push("Le projet ne semble pas réel.");
  if (yes(q?.location_confirmable ?? null) === false) risks.push("La localisation est difficile à confirmer.");
  if (yes(q?.is_decision_maker ?? null) === false) risks.push("Le prospect n'est pas décisionnaire.");
  if (yes(q?.deadline_is_reasonable ?? null) === false) risks.push("Le délai souhaité semble irréaliste.");

  return {
    score,
    level,
    levelLabel: QUALIFICATION_LEVELS[level],
    criteria,
    positives: criteria.filter((c) => c.met === true).map((c) => c.label),
    missing: criteria.filter((c) => c.met === null).map((c) => c.label),
    risks,
  };
}

function pinMet(q: Partial<LeadQualification> | null, p: Partial<LeadProjectDetails> | null): boolean | null {
  const hasPin = yes(p?.has_exact_pin ?? null);
  const confirmable = yes(q?.location_confirmable ?? null);
  if (hasPin === true || confirmable === true) return true;
  if (hasPin == null && confirmable == null) return null;
  return false;
}

function deadlineMet(q: Partial<LeadQualification> | null, p: Partial<LeadProjectDetails> | null): boolean | null {
  const reasonable = yes(q?.deadline_is_reasonable ?? null);
  if (reasonable != null) return reasonable && Boolean(p?.desired_deadline);
  return p?.desired_deadline ? true : null;
}

function supportsMet(p: Partial<LeadProjectDetails> | null): boolean | null {
  if (!p) return null;
  const vals = [p.has_photos, p.has_videos, p.has_plans, p.has_3d_renders];
  if (vals.every((v) => v == null)) return null;
  return vals.some((v) => v === 1);
}
