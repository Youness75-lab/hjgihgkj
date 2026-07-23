import type Database from "better-sqlite3";
import { newId } from "../id";
import { now } from "../db";
import { normalizePhone } from "@/domain/phone";
import { canTransition, isQualificationComplete, type TransitionContext } from "@/domain/status";
import { canEditLead, hasCapability, PERMISSION_DENIED } from "@/domain/permissions";
import { STATUS_LABELS, ACTIVE_STATUSES } from "@/domain/constants";
import type { Lead, LeadQualification, LeadProjectDetails, LeadStatus, Priority, Profile } from "@/domain/types";
import { logActivity, notify } from "./activity";

export type Result<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; duplicate?: Lead };

export function getLead(db: Database.Database, id: string): Lead | undefined {
  return db.prepare(`SELECT * FROM leads WHERE id = ?`).get(id) as Lead | undefined;
}

export function getQualification(db: Database.Database, leadId: string): LeadQualification | undefined {
  return db.prepare(`SELECT * FROM lead_qualification WHERE lead_id = ?`).get(leadId) as LeadQualification | undefined;
}

export function getProjectDetails(db: Database.Database, leadId: string): LeadProjectDetails | undefined {
  return db.prepare(`SELECT * FROM lead_project_details WHERE lead_id = ?`).get(leadId) as
    | LeadProjectDetails
    | undefined;
}

export function hasMinimalProjectInfo(p: LeadProjectDetails | undefined | null): boolean {
  return Boolean(p && p.city && p.property_type && p.has_exact_pin != null);
}

export function findDuplicate(
  db: Database.Database,
  input: { normalizedPhone: string; email?: string | null; excludeId?: string },
): Lead | undefined {
  const rows = db
    .prepare(
      `SELECT * FROM leads WHERE merged_into_id IS NULL AND (normalized_phone = ? OR (email IS NOT NULL AND ? IS NOT NULL AND lower(email) = lower(?)))
       ORDER BY created_at ASC`,
    )
    .all(input.normalizedPhone, input.email ?? null, input.email ?? null) as Lead[];
  return rows.find((r) => r.id !== input.excludeId);
}

export interface CreateLeadInput {
  display_name: string;
  company_name?: string | null;
  whatsapp_number: string;
  country_code: string;
  email?: string | null;
  contact_type: string;
  source: string;
  campaign?: string | null;
  assigned_to?: string | null;
  initial_note?: string | null;
  priority?: Priority;
  /** Si vrai, ignore la détection de doublon (après confirmation explicite). */
  force?: boolean;
  is_demo?: boolean;
}

export function createLead(db: Database.Database, user: Profile, input: CreateLeadInput): Result<Lead> {
  if (!hasCapability(user.role, "leads.create")) return { ok: false, error: PERMISSION_DENIED };
  if (!input.display_name?.trim()) return { ok: false, error: "Le nom du lead est obligatoire." };
  if (!input.source) return { ok: false, error: "La source est obligatoire." };
  if (!input.contact_type) return { ok: false, error: "Le type de contact est obligatoire." };

  const phone = normalizePhone(input.whatsapp_number, input.country_code);
  if (!phone.ok || !phone.normalized) return { ok: false, error: phone.error ?? "Numéro invalide." };

  if (!input.force) {
    const duplicate = findDuplicate(db, { normalizedPhone: phone.normalized, email: input.email });
    if (duplicate) {
      return { ok: false, error: "Ce numéro existe déjà dans le CRM.", duplicate };
    }
  }

  const id = newId();
  const ts = now();
  const assignedTo = input.assigned_to ?? null;
  const status: LeadStatus = assignedTo ? "premier_contact" : "nouveau";

  db.prepare(
    `INSERT INTO leads (id, display_name, company_name, whatsapp_number, normalized_phone, email, country_code,
      contact_type, source, campaign, status, priority, assigned_to, created_by, created_at, updated_at, last_activity_at, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.display_name.trim(),
    input.company_name?.trim() || null,
    input.whatsapp_number.trim(),
    phone.normalized,
    input.email?.trim() || null,
    input.country_code,
    input.contact_type,
    input.source,
    input.campaign?.trim() || null,
    status,
    input.priority ?? "normal",
    assignedTo,
    user.id,
    ts,
    ts,
    ts,
    input.is_demo ? 1 : 0,
  );

  logActivity(db, {
    leadId: id,
    type: "lead_created",
    title: "Lead créé",
    description: `Source : ${input.source}${input.campaign ? ` — Campagne : ${input.campaign}` : ""}`,
    userId: user.id,
  });

  if (assignedTo) {
    db.prepare(
      `INSERT INTO lead_assignments (id, lead_id, previous_owner, new_owner, reason, assigned_by, created_at)
       VALUES (?, ?, NULL, ?, NULL, ?, ?)`,
    ).run(newId(), id, assignedTo, user.id, ts);
    logActivity(db, {
      leadId: id, type: "assigned", title: "Lead attribué",
      newValue: assignedTo, userId: user.id,
    });
    if (assignedTo !== user.id) {
      notify(db, { userId: assignedTo, type: "lead_assigned", title: "Nouveau lead attribué", message: input.display_name, leadId: id });
    }
  }

  if (input.initial_note?.trim()) {
    db.prepare(
      `INSERT INTO lead_notes (id, lead_id, content, pinned, created_by, created_at, updated_at)
       VALUES (?, ?, ?, 0, ?, ?, ?)`,
    ).run(newId(), id, input.initial_note.trim(), user.id, ts, ts);
    logActivity(db, { leadId: id, type: "note_added", title: "Note ajoutée", userId: user.id });
  }

  return { ok: true, data: getLead(db, id)! };
}

/** Fusionne un doublon dans le lead existant (conserve l'historique des deux). */
export function mergeLeadInto(db: Database.Database, user: Profile, duplicateId: string, targetId: string): Result {
  if (!hasCapability(user.role, "leads.edit")) return { ok: false, error: PERMISSION_DENIED };
  const dup = getLead(db, duplicateId);
  const target = getLead(db, targetId);
  if (!dup || !target) return { ok: false, error: "Lead introuvable." };
  const ts = now();
  const merge = db.transaction(() => {
    db.prepare(`UPDATE leads SET merged_into_id = ?, status = 'archive', archived_at = ?, updated_at = ? WHERE id = ?`)
      .run(targetId, ts, ts, duplicateId);
    db.prepare(`UPDATE leads SET email = COALESCE(email, ?), company_name = COALESCE(company_name, ?), updated_at = ? WHERE id = ?`)
      .run(dup.email, dup.company_name, ts, targetId);
    logActivity(db, {
      leadId: targetId, type: "merged", title: "Fusion avec un doublon",
      description: `Lead « ${dup.display_name} » fusionné dans cette fiche.`, userId: user.id,
    });
    logActivity(db, {
      leadId: duplicateId, type: "merged_away", title: "Fusionné dans un autre lead",
      newValue: targetId, userId: user.id, bumpActivity: false,
    });
  });
  merge();
  return { ok: true, data: undefined };
}

export function assignLead(
  db: Database.Database,
  user: Profile,
  leadId: string,
  newOwnerId: string,
  reason?: string | null,
): Result<Lead> {
  if (!hasCapability(user.role, "leads.assign")) return { ok: false, error: PERMISSION_DENIED };
  // Un commercial peut uniquement prendre un lead pour lui-même ; l'admin attribue librement.
  if (user.role === "sales" && newOwnerId !== user.id) {
    return { ok: false, error: "Seul un administrateur peut attribuer un lead à un autre membre." };
  }
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  const owner = db.prepare(`SELECT * FROM profiles WHERE id = ? AND active = 1`).get(newOwnerId) as Profile | undefined;
  if (!owner) return { ok: false, error: "Ce membre de l'équipe est introuvable ou désactivé." };
  if (owner.role === "viewer") return { ok: false, error: "Un observateur ne peut pas être responsable d'un lead." };
  if (lead.assigned_to === newOwnerId) return { ok: false, error: "Ce lead est déjà attribué à ce membre." };

  const ts = now();
  const previous = lead.assigned_to;
  const newStatus: LeadStatus =
    lead.status === "nouveau" || lead.status === "a_attribuer" ? "premier_contact" : lead.status;

  const run = db.transaction(() => {
    db.prepare(`UPDATE leads SET assigned_to = ?, status = ?, updated_at = ? WHERE id = ?`).run(newOwnerId, newStatus, ts, leadId);
    db.prepare(
      `INSERT INTO lead_assignments (id, lead_id, previous_owner, new_owner, reason, assigned_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(newId(), leadId, previous, newOwnerId, reason?.trim() || null, user.id, ts);
    logActivity(db, {
      leadId, type: previous ? "reassigned" : "assigned",
      title: previous ? "Lead réattribué" : "Lead attribué",
      oldValue: previous, newValue: newOwnerId,
      description: reason?.trim() || null, userId: user.id,
    });
    if (newStatus !== lead.status) {
      logActivity(db, {
        leadId, type: "status_changed", title: "Changement de statut",
        oldValue: lead.status, newValue: newStatus, userId: user.id,
      });
    }
    if (newOwnerId !== user.id) {
      notify(db, { userId: newOwnerId, type: "lead_assigned", title: "Nouveau lead attribué", message: lead.display_name, leadId });
    }
  });
  run();
  return { ok: true, data: getLead(db, leadId)! };
}

/** Attribution automatique round-robin parmi les commerciaux actifs et disponibles. */
export function pickRoundRobinOwner(db: Database.Database): string | null {
  const enabled = db.prepare(`SELECT value FROM app_settings WHERE key = 'round_robin_enabled'`).get() as
    | { value: string }
    | undefined;
  if (enabled?.value === "false") return null;
  const candidates = db
    .prepare(
      `SELECT p.id,
        (SELECT COUNT(*) FROM leads l WHERE l.assigned_to = p.id AND l.status IN (${ACTIVE_STATUSES.map(() => "?").join(",")})) AS load
       FROM profiles p
       WHERE p.active = 1 AND p.available_for_assignment = 1 AND p.role IN ('admin', 'sales')
       ORDER BY load ASC, p.created_at ASC`,
    )
    .all(...ACTIVE_STATUSES) as { id: string; load: number }[];
  return candidates[0]?.id ?? null;
}

export interface ChangeStatusInput {
  target: LeadStatus;
  reason?: string | null;
  reasonComment?: string | null;
  followUpDate?: string | null;
  /** Forçage admin : justification écrite obligatoire. */
  force?: boolean;
  forceJustification?: string | null;
}

export function changeStatus(db: Database.Database, user: Profile, leadId: string, input: ChangeStatusInput): Result<Lead> {
  if (!hasCapability(user.role, "leads.change_status")) return { ok: false, error: PERMISSION_DENIED };
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!canEditLead(user, lead)) return { ok: false, error: PERMISSION_DENIED };

  const qualification = getQualification(db, leadId) ?? null;
  const project = getProjectDetails(db, leadId) ?? null;
  const hasContact = Boolean(
    db.prepare(`SELECT 1 FROM lead_activities WHERE lead_id = ? AND activity_type IN ('first_message_sent', 'message_sent', 'called') LIMIT 1`).get(leadId),
  );

  const ctx: TransitionContext = {
    hasContactActivity: hasContact,
    qualification,
    hasMinimalProjectInfo: hasMinimalProjectInfo(project),
    reason: input.reason,
    reasonComment: input.reasonComment,
    followUpDate: input.followUpDate,
  };

  const check = canTransition(lead, input.target, ctx);
  let forced = false;
  if (!check.ok) {
    if (input.force && hasCapability(user.role, "leads.force_status")) {
      if (!input.forceJustification?.trim()) {
        return { ok: false, error: "Une justification écrite est obligatoire pour forcer cette transition." };
      }
      if (lead.status === input.target) return { ok: false, error: check.error! };
      forced = true;
    } else {
      return { ok: false, error: check.error! };
    }
  }

  const ts = now();
  const run = db.transaction(() => {
    const updates: string[] = ["status = ?", "updated_at = ?"];
    const params: unknown[] = [input.target, ts];
    if (input.target === "non_qualifie") {
      updates.push("disqualification_reason = ?", "disqualification_comment = ?");
      params.push(input.reason ?? null, input.reasonComment ?? null);
    }
    if (input.target === "perdu") {
      updates.push("lost_reason = ?", "lost_comment = ?");
      params.push(input.reason ?? null, input.reasonComment ?? null);
    }
    if (input.target === "archive") {
      updates.push("archived_at = ?", "status_before_archive = ?");
      params.push(ts, lead.status);
    }
    if (input.target === "a_relancer" && input.followUpDate) {
      updates.push("next_action_at = ?");
      params.push(input.followUpDate);
    }
    params.push(leadId);
    db.prepare(`UPDATE leads SET ${updates.join(", ")} WHERE id = ?`).run(...params);

    logActivity(db, {
      leadId, type: forced ? "status_forced" : "status_changed",
      title: forced ? "Statut forcé par un administrateur" : "Changement de statut",
      oldValue: lead.status, newValue: input.target,
      description: forced
        ? `Justification : ${input.forceJustification!.trim()}`
        : input.reason
          ? `Motif : ${input.reason}${input.reasonComment ? ` — ${input.reasonComment}` : ""}`
          : null,
      userId: user.id,
    });

    if (input.target === "a_relancer" && input.followUpDate) {
      db.prepare(
        `INSERT INTO tasks (id, lead_id, title, task_type, status, priority, assigned_to, due_date, created_by, created_at, updated_at)
         VALUES (?, ?, ?, 'Relancer sur WhatsApp', 'a_faire', ?, ?, ?, ?, ?, ?)`,
      ).run(newId(), leadId, `Relancer ${lead.display_name}`, lead.priority, lead.assigned_to ?? user.id, input.followUpDate, user.id, ts, ts);
      logActivity(db, { leadId, type: "task_created", title: "Relance planifiée", newValue: input.followUpDate, userId: user.id });
    }

    if (input.target === "pret_guide" && lead.assigned_to && lead.assigned_to !== user.id) {
      notify(db, { userId: lead.assigned_to, type: "ready_for_guide", title: "Lead prêt pour le guide", message: lead.display_name, leadId });
    }
  });
  run();
  return { ok: true, data: getLead(db, leadId)! };
}

/** Restauration d'un lead archivé (admin uniquement). */
export function restoreLead(db: Database.Database, user: Profile, leadId: string): Result<Lead> {
  if (!hasCapability(user.role, "leads.restore_archived")) return { ok: false, error: PERMISSION_DENIED };
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (lead.status !== "archive") return { ok: false, error: "Ce lead n'est pas archivé." };
  const restored = (lead.status_before_archive as LeadStatus) || "nouveau";
  const ts = now();
  db.prepare(`UPDATE leads SET status = ?, archived_at = NULL, status_before_archive = NULL, updated_at = ? WHERE id = ?`)
    .run(restored, ts, leadId);
  logActivity(db, {
    leadId, type: "restored", title: "Lead restauré",
    oldValue: "archive", newValue: restored, userId: user.id,
  });
  return { ok: true, data: getLead(db, leadId)! };
}

/** Enregistre l'envoi manuel du premier message WhatsApp. */
export function markFirstMessageSent(db: Database.Database, user: Profile, leadId: string): Result<Lead> {
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!canEditLead(user, lead) || !hasCapability(user.role, "leads.change_status")) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  const already = db
    .prepare(`SELECT 1 FROM lead_activities WHERE lead_id = ? AND activity_type = 'first_message_sent' LIMIT 1`)
    .get(leadId);
  if (already) return { ok: false, error: "Le premier message a déjà été enregistré pour ce lead." };

  logActivity(db, {
    leadId, type: "first_message_sent", title: "Premier message envoyé",
    description: "Envoi confirmé manuellement via WhatsApp.", userId: user.id,
  });
  if (lead.status === "premier_contact") {
    const ts = now();
    db.prepare(`UPDATE leads SET status = 'contacte', updated_at = ? WHERE id = ?`).run(ts, leadId);
    logActivity(db, {
      leadId, type: "status_changed", title: "Changement de statut",
      oldValue: lead.status, newValue: "contacte", userId: user.id,
    });
  }
  return { ok: true, data: getLead(db, leadId)! };
}

/** Enregistre qu'une réponse du prospect a été reçue. */
export function recordResponse(db: Database.Database, user: Profile, leadId: string): Result<Lead> {
  const lead = getLead(db, leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!canEditLead(user, lead) || !hasCapability(user.role, "leads.change_status")) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  logActivity(db, { leadId, type: "response_received", title: "Réponse du prospect enregistrée", userId: user.id });
  if (lead.status === "contacte" || lead.status === "a_relancer") {
    const ts = now();
    db.prepare(`UPDATE leads SET status = 'qualification', updated_at = ? WHERE id = ?`).run(ts, leadId);
    logActivity(db, {
      leadId, type: "status_changed", title: "Changement de statut",
      oldValue: lead.status, newValue: "qualification", userId: user.id,
    });
  }
  return { ok: true, data: getLead(db, leadId)! };
}

export { STATUS_LABELS, isQualificationComplete };
