"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getCurrentUser, login, logout } from "@/lib/auth";
import type { Profile, LeadStatus, Priority, Role, TaskStatus } from "@/domain/types";
import { canEditLead, PERMISSION_DENIED } from "@/domain/permissions";
import * as leads from "@/lib/services/leads";
import * as qualification from "@/lib/services/qualification";
import * as tasks from "@/lib/services/tasks";
import * as notes from "@/lib/services/notes";
import * as team from "@/lib/services/team";
import * as quickReplies from "@/lib/services/quickReplies";
import { newId } from "@/lib/id";
import { now } from "@/lib/db";

export type ActionResult<T = unknown> =
  | { ok: true; data?: T }
  | { ok: false; error: string; duplicateId?: string; duplicateName?: string; duplicateStatus?: string };

async function withUser<T>(fn: (user: Profile) => ActionResult<T> | Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?expired=1");
  const result = await fn(user);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

function fromService<T>(r: leads.Result<T>): ActionResult<T> {
  if (r.ok) return { ok: true, data: r.data };
  return {
    ok: false,
    error: r.error,
    duplicateId: r.duplicate?.id,
    duplicateName: r.duplicate?.display_name,
    duplicateStatus: r.duplicate?.status,
  };
}

// ---------- Authentification ----------

export async function loginAction(_prev: unknown, formData: FormData): Promise<{ error?: string }> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const result = await login(email, password);
  if (!result.ok) return { error: result.error };
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await logout();
  redirect("/login");
}

// ---------- Leads ----------

export async function createLeadAction(input: {
  display_name: string;
  company_name?: string;
  whatsapp_number: string;
  country_code: string;
  email?: string;
  contact_type: string;
  source: string;
  campaign?: string;
  assigned_to?: string | null;
  auto_assign?: boolean;
  initial_note?: string;
  force?: boolean;
}): Promise<ActionResult<{ id: string }>> {
  return withUser((user) => {
    const db = getDb();
    let assignedTo = input.assigned_to || null;
    if (!assignedTo && input.auto_assign) {
      assignedTo = leads.pickRoundRobinOwner(db);
    }
    const r = leads.createLead(db, user, { ...input, assigned_to: assignedTo });
    if (!r.ok) return fromService(r);
    return { ok: true, data: { id: r.data.id } };
  });
}

export async function mergeLeadAction(duplicateId: string, targetId: string): Promise<ActionResult> {
  return withUser((user) => fromService(leads.mergeLeadInto(getDb(), user, duplicateId, targetId)));
}

export async function assignLeadAction(leadId: string, ownerId: string, reason?: string): Promise<ActionResult> {
  return withUser((user) => fromService(leads.assignLead(getDb(), user, leadId, ownerId, reason)));
}

export async function autoAssignLeadAction(leadId: string): Promise<ActionResult> {
  return withUser((user) => {
    const db = getDb();
    const ownerId = leads.pickRoundRobinOwner(db);
    if (!ownerId) return { ok: false, error: "Aucun commercial disponible pour l'attribution automatique." };
    return fromService(leads.assignLead(db, user, leadId, ownerId, "Attribution automatique (round-robin)"));
  });
}

export async function changeStatusAction(leadId: string, input: {
  target: LeadStatus;
  reason?: string;
  reasonComment?: string;
  followUpDate?: string;
  force?: boolean;
  forceJustification?: string;
}): Promise<ActionResult> {
  return withUser((user) => fromService(leads.changeStatus(getDb(), user, leadId, input)));
}

export async function markFirstMessageSentAction(leadId: string): Promise<ActionResult> {
  return withUser((user) => fromService(leads.markFirstMessageSent(getDb(), user, leadId)));
}

export async function recordResponseAction(leadId: string): Promise<ActionResult> {
  return withUser((user) => fromService(leads.recordResponse(getDb(), user, leadId)));
}

export async function restoreLeadAction(leadId: string): Promise<ActionResult> {
  return withUser((user) => fromService(leads.restoreLead(getDb(), user, leadId)));
}

export async function updateLeadPriorityAction(leadId: string, priority: Priority): Promise<ActionResult> {
  return withUser((user) => {
    const db = getDb();
    const lead = leads.getLead(db, leadId);
    if (!lead) return { ok: false, error: "Lead introuvable." };
    if (!canEditLead(user, lead)) return { ok: false, error: PERMISSION_DENIED };
    db.prepare(`UPDATE leads SET priority = ?, updated_at = ? WHERE id = ?`).run(priority, now(), leadId);
    return { ok: true };
  });
}

// ---------- Qualification ----------

export async function saveQualificationStepAction(
  leadId: string,
  input: qualification.SaveStepInput,
): Promise<ActionResult<{ score: number }>> {
  return withUser((user) => fromService(qualification.saveQualificationStep(getDb(), user, leadId, input)));
}

export async function completeQualificationAction(leadId: string): Promise<ActionResult> {
  return withUser((user) => fromService(qualification.completeQualification(getDb(), user, leadId)));
}

// ---------- Relances / actions ----------

export async function createTaskAction(input: tasks.CreateTaskInput): Promise<ActionResult> {
  return withUser((user) => fromService(tasks.createTask(getDb(), user, input)));
}

export async function updateTaskStatusAction(taskId: string, status: TaskStatus): Promise<ActionResult> {
  return withUser((user) => fromService(tasks.updateTaskStatus(getDb(), user, taskId, status)));
}

// ---------- Notes ----------

export async function addNoteAction(leadId: string, content: string, mentionedUserId?: string): Promise<ActionResult> {
  return withUser((user) => fromService(notes.addNote(getDb(), user, leadId, content, mentionedUserId)));
}

export async function editNoteAction(noteId: string, content: string): Promise<ActionResult> {
  return withUser((user) => fromService(notes.editNote(getDb(), user, noteId, content)));
}

export async function deleteNoteAction(noteId: string): Promise<ActionResult> {
  return withUser((user) => fromService(notes.deleteNote(getDb(), user, noteId)));
}

export async function togglePinNoteAction(noteId: string): Promise<ActionResult> {
  return withUser((user) => fromService(notes.togglePin(getDb(), user, noteId)));
}

// ---------- Équipe & paramètres ----------

export async function createTeamMemberAction(input: {
  full_name: string; email: string; password: string; role: Role; phone?: string;
}): Promise<ActionResult> {
  return withUser((user) => fromService(team.createTeamMember(getDb(), user, input)));
}

export async function updateTeamMemberAction(
  memberId: string,
  input: Partial<{ full_name: string; role: Role; active: boolean; available_for_assignment: boolean; password: string }>,
): Promise<ActionResult> {
  return withUser((user) => fromService(team.updateTeamMember(getDb(), user, memberId, input)));
}

export async function setSettingAction(key: string, value: string): Promise<ActionResult> {
  return withUser((user) => fromService(team.setSetting(getDb(), user, key, value)));
}

// ---------- Réponses rapides ----------

export async function saveQuickReplyAction(input: {
  id?: string; title: string; category: string; content: string; active?: boolean;
}): Promise<ActionResult> {
  return withUser((user) => fromService(quickReplies.saveQuickReply(getDb(), user, input)));
}

// ---------- Notifications ----------

export async function markNotificationsReadAction(): Promise<ActionResult> {
  return withUser((user) => {
    getDb().prepare(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL`).run(now(), user.id);
    return { ok: true };
  });
}

// ---------- Vues enregistrées ----------

export async function saveViewAction(name: string, filters: string): Promise<ActionResult> {
  return withUser((user) => {
    if (!name.trim()) return { ok: false, error: "Le nom de la vue est obligatoire." };
    getDb()
      .prepare(`INSERT INTO saved_views (id, user_id, name, filters, created_at) VALUES (?, ?, ?, ?, ?)`)
      .run(newId(), user.id, name.trim(), filters, now());
    return { ok: true };
  });
}

export async function deleteViewAction(viewId: string): Promise<ActionResult> {
  return withUser((user) => {
    getDb().prepare(`DELETE FROM saved_views WHERE id = ? AND user_id = ?`).run(viewId, user.id);
    return { ok: true };
  });
}
