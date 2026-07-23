import { beforeEach, describe, expect, it } from "vitest";
import type Database from "better-sqlite3";
import { makeLead, makeUser, testDb } from "./helpers";
import { createTask, isOverdue, todayStr, updateTaskStatus } from "@/lib/services/tasks";
import type { Profile } from "@/domain/types";

let db: Database.Database;
let admin: Profile;
let sales: Profile;

beforeEach(() => {
  db = testDb();
  admin = makeUser(db, "admin");
  sales = makeUser(db, "sales");
});

describe("relances (tâches)", () => {
  it("crée une relance et met à jour la prochaine action du lead", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const r = createTask(db, sales, {
      leadId: lead.id, taskType: "Relancer sur WhatsApp", dueDate: "2030-05-01",
    });
    expect(r.ok).toBe(true);
    const row = db.prepare(`SELECT next_action_at FROM leads WHERE id = ?`).get(lead.id) as { next_action_at: string };
    expect(row.next_action_at).toBe("2030-05-01");
  });

  it("refuse une relance sans date", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const r = createTask(db, sales, { leadId: lead.id, taskType: "Appeler", dueDate: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("Une date de relance est obligatoire.");
  });

  it("détecte une relance en retard", () => {
    expect(isOverdue({ due_date: "2020-01-01", status: "a_faire" }, todayStr())).toBe(true);
    expect(isOverdue({ due_date: "2099-01-01", status: "a_faire" }, todayStr())).toBe(false);
    expect(isOverdue({ due_date: "2020-01-01", status: "terminee" }, todayStr())).toBe(false);
  });

  it("terminer une relance recalcule la prochaine action et refuse de la terminer deux fois", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const t1 = createTask(db, sales, { leadId: lead.id, taskType: "Appeler", dueDate: "2030-01-01" });
    createTask(db, sales, { leadId: lead.id, taskType: "Relancer sur WhatsApp", dueDate: "2030-02-01" });
    if (!t1.ok) throw new Error("setup");
    const done = updateTaskStatus(db, sales, t1.data.id, "terminee");
    expect(done.ok).toBe(true);
    const row = db.prepare(`SELECT next_action_at FROM leads WHERE id = ?`).get(lead.id) as { next_action_at: string };
    expect(row.next_action_at).toBe("2030-02-01");
    const again = updateTaskStatus(db, sales, t1.data.id, "terminee");
    expect(again.ok).toBe(false);
  });
});
