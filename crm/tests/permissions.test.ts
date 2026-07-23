import { beforeEach, describe, expect, it } from "vitest";
import type Database from "better-sqlite3";
import { makeLead, makeUser, testDb } from "./helpers";
import { assignLead, changeStatus, createLead } from "@/lib/services/leads";
import { saveQualificationStep } from "@/lib/services/qualification";
import { addNote } from "@/lib/services/notes";
import { createTeamMember, updateTeamMember } from "@/lib/services/team";
import { saveQuickReply } from "@/lib/services/quickReplies";
import { canEditLead, hasCapability, PERMISSION_DENIED } from "@/domain/permissions";
import type { Profile } from "@/domain/types";

let db: Database.Database;
let admin: Profile;
let sales: Profile;
let viewer: Profile;

beforeEach(() => {
  db = testDb();
  admin = makeUser(db, "admin");
  sales = makeUser(db, "sales");
  viewer = makeUser(db, "viewer");
});

describe("permissions administrateur", () => {
  it("peut gérer les utilisateurs, les paramètres et forcer les statuts", () => {
    expect(hasCapability("admin", "users.manage")).toBe(true);
    expect(hasCapability("admin", "leads.force_status")).toBe(true);
    expect(hasCapability("admin", "settings.manage")).toBe(true);
    const r = createTeamMember(db, admin, {
      full_name: "Nouveau", email: "n@t.local", password: "motdepasse", role: "sales",
    });
    expect(r.ok).toBe(true);
  });

  it("peut modifier un lead attribué à quelqu'un d'autre", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    expect(canEditLead(admin, lead)).toBe(true);
  });

  it("désactiver un compte supprime ses sessions", () => {
    db.prepare(`INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES ('s1', ?, '', '2099-01-01')`).run(sales.id);
    const r = updateTeamMember(db, admin, sales.id, { active: false });
    expect(r.ok).toBe(true);
    const sessions = db.prepare(`SELECT * FROM sessions WHERE user_id = ?`).all(sales.id);
    expect(sessions).toHaveLength(0);
  });
});

describe("permissions commercial", () => {
  it("ne peut pas gérer les utilisateurs ni modifier les rôles", () => {
    expect(hasCapability("sales", "users.manage")).toBe(false);
    const r = createTeamMember(db, sales, {
      full_name: "X", email: "x@t.local", password: "motdepasse", role: "admin",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe(PERMISSION_DENIED);
    const u = updateTeamMember(db, sales, sales.id, { role: "admin" });
    expect(u.ok).toBe(false);
  });

  it("ne peut pas modifier un lead attribué à un autre commercial", () => {
    const sales2 = makeUser(db, "sales", "Sales 2");
    const lead = makeLead(db, admin, { assigned_to: sales2.id });
    expect(canEditLead(sales, lead)).toBe(false);
    const r = changeStatus(db, sales, lead.id, { target: "archive" });
    expect(r.ok).toBe(false);
  });

  it("peut prendre un lead pour lui-même mais pas l'attribuer à un autre", () => {
    const sales2 = makeUser(db, "sales", "Sales 2");
    const lead = makeLead(db, admin);
    const toSelf = assignLead(db, sales, lead.id, sales.id);
    expect(toSelf.ok).toBe(true);
    const lead2 = makeLead(db, admin);
    const toOther = assignLead(db, sales, lead2.id, sales2.id);
    expect(toOther.ok).toBe(false);
  });

  it("ne peut pas modifier les réponses rapides", () => {
    const r = saveQuickReply(db, sales, { title: "T", category: "C", content: "X" });
    expect(r.ok).toBe(false);
  });
});

describe("permissions observateur", () => {
  it("ne peut modifier aucune donnée commerciale (règles serveur, pas seulement UI)", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    expect(canEditLead(viewer, lead)).toBe(false);

    const create = createLead(db, viewer, {
      display_name: "X", whatsapp_number: "0655443322", country_code: "+212",
      contact_type: "Agence", source: "Meta Ads",
    });
    expect(create.ok).toBe(false);

    expect(changeStatus(db, viewer, lead.id, { target: "archive" }).ok).toBe(false);
    expect(assignLead(db, viewer, lead.id, viewer.id).ok).toBe(false);
    expect(addNote(db, viewer, lead.id, "note interdite").ok).toBe(false);
    expect(saveQualificationStep(db, viewer, lead.id, { step: 1 }).ok).toBe(false);
  });

  it("un observateur ne peut pas être responsable d'un lead", () => {
    const lead = makeLead(db, admin);
    const r = assignLead(db, admin, lead.id, viewer.id);
    expect(r.ok).toBe(false);
  });
});
