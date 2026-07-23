import type Database from "better-sqlite3";
import { newId } from "../id";
import { now } from "../db";
import { computeScore } from "@/domain/scoring";
import { canEditLead, hasCapability, PERMISSION_DENIED } from "@/domain/permissions";
import type { LeadProjectDetails, LeadQualification, Profile } from "@/domain/types";
import { getLead, getProjectDetails, getQualification, type Result } from "./leads";
import { logActivity } from "./activity";

/** Démarre (ou reprend) la qualification. Idempotent. */
export function startQualification(db: Database.Database, user: Profile, leadId: string): Result<LeadQualification> {
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!hasCapability(user.role, "qualification.edit") || !canEditLead(user, lead)) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  let q = getQualification(db, leadId);
  if (!q) {
    const ts = now();
    db.prepare(
      `INSERT INTO lead_qualification (id, lead_id, current_step, started_at, updated_at) VALUES (?, ?, 1, ?, ?)`,
    ).run(newId(), leadId, ts, ts);
    q = getQualification(db, leadId)!;
    logActivity(db, { leadId, type: "qualification_started", title: "Qualification commencée", userId: user.id });
  }
  return { ok: true, data: q };
}

const QUALIFICATION_FIELDS = [
  "contact_role", "represents_company", "is_decision_maker", "other_decision_makers",
  "decision_maker_status", "need_matches_service", "location_confirmable", "project_appears_real",
  "deadline_is_reasonable", "premium_service_understood", "information_complete", "needs_more_info",
  "recommendation",
] as const;

const PROJECT_FIELDS = [
  "property_type", "city", "area", "project_status", "is_marketed", "number_of_properties",
  "has_exact_pin", "location_notes", "distribution_channels", "primary_goal",
  "has_photos", "has_videos", "has_plans", "has_3d_renders", "wants_3d",
  "preferred_language", "desired_deadline", "additional_details",
] as const;

export interface SaveStepInput {
  step: number;
  qualification?: Partial<Record<(typeof QUALIFICATION_FIELDS)[number], string | number | null>>;
  project?: Partial<Record<(typeof PROJECT_FIELDS)[number], string | number | null>>;
  /** Nom d'entreprise saisi à l'étape 1 (mis à jour sur la fiche lead). */
  companyName?: string | null;
}

/** Sauvegarde progressive d'une étape de l'assistant. Recalcule le score à chaque enregistrement. */
export function saveQualificationStep(db: Database.Database, user: Profile, leadId: string, input: SaveStepInput): Result<{ score: number }> {
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!hasCapability(user.role, "qualification.edit") || !canEditLead(user, lead)) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  const started = startQualification(db, user, leadId);
  if (!started.ok) return started;

  const ts = now();
  const run = db.transaction(() => {
    if (input.qualification) {
      const sets: string[] = [];
      const params: unknown[] = [];
      for (const field of QUALIFICATION_FIELDS) {
        if (field in input.qualification!) {
          sets.push(`${field} = ?`);
          params.push(input.qualification![field] ?? null);
        }
      }
      sets.push("current_step = ?", "updated_at = ?");
      params.push(Math.max(input.step, started.data.current_step), ts, leadId);
      db.prepare(`UPDATE lead_qualification SET ${sets.join(", ")} WHERE lead_id = ?`).run(...params);
    } else {
      db.prepare(`UPDATE lead_qualification SET current_step = ?, updated_at = ? WHERE lead_id = ?`)
        .run(Math.max(input.step, started.data.current_step), ts, leadId);
    }

    if (input.project) {
      const existing = getProjectDetails(db, leadId);
      if (!existing) {
        db.prepare(`INSERT INTO lead_project_details (id, lead_id, updated_at) VALUES (?, ?, ?)`).run(newId(), leadId, ts);
      }
      const sets: string[] = [];
      const params: unknown[] = [];
      for (const field of PROJECT_FIELDS) {
        if (field in input.project!) {
          sets.push(`${field} = ?`);
          params.push(input.project![field] ?? null);
        }
      }
      if (sets.length) {
        sets.push("updated_at = ?");
        params.push(ts, leadId);
        db.prepare(`UPDATE lead_project_details SET ${sets.join(", ")} WHERE lead_id = ?`).run(...params);
      }
    }

    if (input.companyName?.trim()) {
      db.prepare(`UPDATE leads SET company_name = ?, updated_at = ? WHERE id = ?`).run(input.companyName.trim(), ts, leadId);
    }

    // Recalcule le score indicatif à chaque sauvegarde.
    const q = getQualification(db, leadId)!;
    const p = getProjectDetails(db, leadId) ?? null;
    const score = computeScore(q, p);
    db.prepare(`UPDATE lead_qualification SET score = ? WHERE lead_id = ?`).run(score.score, leadId);
    db.prepare(`UPDATE leads SET qualification_score = ?, qualification_level = ?, last_activity_at = ?, updated_at = ? WHERE id = ?`)
      .run(score.score, score.levelLabel, ts, ts, leadId);
  });
  run();

  const q = getQualification(db, leadId)!;
  return { ok: true, data: { score: q.score ?? 0 } };
}

/**
 * Termine la qualification (étape 4 validée). Le score est indicatif :
 * la décision finale (qualifié / non qualifié) reste manuelle.
 */
export function completeQualification(db: Database.Database, user: Profile, leadId: string): Result<LeadQualification> {
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!hasCapability(user.role, "qualification.edit") || !canEditLead(user, lead)) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  const q = getQualification(db, leadId);
  if (!q) return { ok: false, error: "La qualification n'a pas encore été commencée." };
  if (!q.recommendation) return { ok: false, error: "Une recommandation finale est obligatoire pour terminer la qualification." };

  const ts = now();
  db.prepare(`UPDATE lead_qualification SET completed_by = ?, completed_at = ?, updated_at = ? WHERE lead_id = ?`)
    .run(user.id, ts, ts, leadId);
  const p = getProjectDetails(db, leadId) ?? null;
  const score = computeScore(q, p);
  logActivity(db, {
    leadId, type: "qualification_completed", title: "Qualification terminée",
    description: `Score : ${score.score}/100 (${score.levelLabel}) — Recommandation : ${q.recommendation}`,
    userId: user.id,
  });
  return { ok: true, data: getQualification(db, leadId)! };
}

export function getScoreForLead(db: Database.Database, leadId: string) {
  const q = getQualification(db, leadId) ?? null;
  const p = getProjectDetails(db, leadId) ?? null;
  return computeScore(q, p);
}

export type { LeadProjectDetails };
