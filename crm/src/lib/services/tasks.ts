import type Database from "better-sqlite3";
import { newId } from "../id";
import { now } from "../db";
import { canEditLead, hasCapability, PERMISSION_DENIED } from "@/domain/permissions";
import type { Priority, Profile, Task, TaskStatus } from "@/domain/types";
import { getLead, type Result } from "./leads";
import { logActivity } from "./activity";

export interface CreateTaskInput {
  leadId: string;
  title?: string;
  taskType: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string | null;
  priority?: Priority;
  assignedTo?: string | null;
  note?: string | null;
}

export function createTask(db: Database.Database, user: Profile, input: CreateTaskInput): Result<Task> {
  const lead = getLead(db, input.leadId);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!hasCapability(user.role, "tasks.manage") || !canEditLead(user, lead)) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  if (!input.dueDate) return { ok: false, error: "Une date de relance est obligatoire." };
  if (!input.taskType) return { ok: false, error: "Le type d'action est obligatoire." };

  const id = newId();
  const ts = now();
  const title = input.title?.trim() || `${input.taskType} — ${lead.display_name}`;
  const assignedTo = input.assignedTo ?? lead.assigned_to ?? user.id;
  const run = db.transaction(() => {
    db.prepare(
      `INSERT INTO tasks (id, lead_id, title, task_type, status, priority, assigned_to, due_date, due_time, note, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'a_faire', ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, input.leadId, title, input.taskType, input.priority ?? "normal", assignedTo, input.dueDate, input.dueTime ?? null, input.note?.trim() || null, user.id, ts, ts);
    db.prepare(`UPDATE leads SET next_action_at = ?, updated_at = ? WHERE id = ?`).run(input.dueDate, ts, input.leadId);
    logActivity(db, {
      leadId: input.leadId, type: "task_created", title: "Action planifiée",
      description: `${input.taskType} — prévue le ${input.dueDate}${input.dueTime ? ` à ${input.dueTime}` : ""}`,
      userId: user.id,
    });
  });
  run();
  return { ok: true, data: db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(id) as Task };
}

export function updateTaskStatus(db: Database.Database, user: Profile, taskId: string, status: TaskStatus): Result<Task> {
  const task = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(taskId) as Task | undefined;
  if (!task) return { ok: false, error: "Action introuvable." };
  const lead = getLead(db, task.lead_id);
  if (!lead) return { ok: false, error: "Lead introuvable." };
  if (!hasCapability(user.role, "tasks.manage") || !canEditLead(user, lead)) {
    return { ok: false, error: PERMISSION_DENIED };
  }
  if (task.status === "terminee" && status === "terminee") {
    return { ok: false, error: "Cette action est déjà terminée." };
  }
  const ts = now();
  const run = db.transaction(() => {
    db.prepare(`UPDATE tasks SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?`)
      .run(status, status === "terminee" ? ts : null, ts, taskId);
    if (status === "terminee") {
      logActivity(db, {
        leadId: task.lead_id, type: "task_completed", title: "Action terminée",
        description: task.title, userId: user.id,
      });
      // Recalcule la prochaine action du lead à partir des tâches restantes.
      const next = db
        .prepare(`SELECT due_date FROM tasks WHERE lead_id = ? AND status IN ('a_faire', 'en_cours') ORDER BY due_date ASC LIMIT 1`)
        .get(task.lead_id) as { due_date: string } | undefined;
      db.prepare(`UPDATE leads SET next_action_at = ?, updated_at = ? WHERE id = ?`).run(next?.due_date ?? null, ts, task.lead_id);
    }
  });
  run();
  return { ok: true, data: db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(taskId) as Task };
}

export function tasksForLead(db: Database.Database, leadId: string): Task[] {
  return db.prepare(`SELECT * FROM tasks WHERE lead_id = ? ORDER BY status IN ('a_faire','en_cours') DESC, due_date ASC`).all(leadId) as Task[];
}

export function isOverdue(task: Pick<Task, "due_date" | "status">, today: string): boolean {
  return (task.status === "a_faire" || task.status === "en_cours") && task.due_date < today;
}

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}
