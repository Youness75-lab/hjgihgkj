import { beforeEach, describe, expect, it } from "vitest";
import type Database from "better-sqlite3";
import { makeLead, makeUser, testDb } from "./helpers";
import {
  assignLead, changeStatus, createLead, markFirstMessageSent, mergeLeadInto,
  pickRoundRobinOwner, recordResponse, restoreLead,
} from "@/lib/services/leads";
import { saveQualificationStep, completeQualification } from "@/lib/services/qualification";
import type { Profile } from "@/domain/types";

let db: Database.Database;
let admin: Profile;
let sales: Profile;

beforeEach(() => {
  db = testDb();
  admin = makeUser(db, "admin");
  sales = makeUser(db, "sales");
});

describe("création d'un lead", () => {
  it("crée un lead avec statut 'nouveau' et une activité de création", () => {
    const lead = makeLead(db, admin);
    expect(lead.status).toBe("nouveau");
    expect(lead.normalized_phone).toMatch(/^\+212\d+$/);
    const acts = db.prepare(`SELECT * FROM lead_activities WHERE lead_id = ?`).all(lead.id);
    expect(acts.length).toBeGreaterThanOrEqual(1);
  });

  it("passe directement en 'premier_contact' si un responsable est fourni", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    expect(lead.status).toBe("premier_contact");
    expect(lead.assigned_to).toBe(sales.id);
  });

  it("refuse un lead sans nom ou sans numéro valide", () => {
    const r1 = createLead(db, admin, {
      display_name: " ", whatsapp_number: "0611111111", country_code: "+212",
      contact_type: "Agence", source: "Meta Ads",
    });
    expect(r1.ok).toBe(false);
    const r2 = createLead(db, admin, {
      display_name: "X", whatsapp_number: "abc", country_code: "+212",
      contact_type: "Agence", source: "Meta Ads",
    });
    expect(r2.ok).toBe(false);
  });
});

describe("détection de doublon", () => {
  it("détecte un doublon par numéro normalisé (formats différents)", () => {
    makeLead(db, admin, { whatsapp_number: "0622334455" });
    const r = createLead(db, admin, {
      display_name: "Doublon", whatsapp_number: "+212 622-33-44-55", country_code: "+212",
      contact_type: "Agence", source: "Facebook",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toBe("Ce numéro existe déjà dans le CRM.");
      expect(r.duplicate).toBeDefined();
    }
  });

  it("détecte un doublon par e-mail", () => {
    makeLead(db, admin, { email: "contact@exemple.com" });
    const r = createLead(db, admin, {
      display_name: "Autre", whatsapp_number: "0699887766", country_code: "+212",
      contact_type: "Agence", source: "Meta Ads", email: "Contact@Exemple.com",
    });
    expect(r.ok).toBe(false);
  });

  it("permet de forcer la création après confirmation, puis de fusionner", () => {
    const original = makeLead(db, admin, { whatsapp_number: "0633445566" });
    const r = createLead(db, admin, {
      display_name: "Doublon volontaire", whatsapp_number: "0633445566", country_code: "+212",
      contact_type: "Agence", source: "Meta Ads", force: true,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const merged = mergeLeadInto(db, admin, r.data.id, original.id);
    expect(merged.ok).toBe(true);
    const dup = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(r.data.id) as { merged_into_id: string };
    expect(dup.merged_into_id).toBe(original.id);
    const acts = db.prepare(`SELECT activity_type FROM lead_activities WHERE lead_id = ?`).all(original.id) as { activity_type: string }[];
    expect(acts.some((a) => a.activity_type === "merged")).toBe(true);
  });
});

describe("attribution", () => {
  it("attribue un lead, enregistre l'historique et notifie le nouveau responsable", () => {
    const lead = makeLead(db, admin);
    const r = assignLead(db, admin, lead.id, sales.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.assigned_to).toBe(sales.id);
    expect(r.data.status).toBe("premier_contact");
    const assignments = db.prepare(`SELECT * FROM lead_assignments WHERE lead_id = ?`).all(lead.id);
    expect(assignments).toHaveLength(1);
    const notifs = db.prepare(`SELECT * FROM notifications WHERE user_id = ?`).all(sales.id);
    expect(notifs).toHaveLength(1);
  });

  it("enregistre ancien et nouveau responsable lors d'une réattribution", () => {
    const sales2 = makeUser(db, "sales", "Sales 2");
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const r = assignLead(db, admin, lead.id, sales2.id, "Charge de travail");
    expect(r.ok).toBe(true);
    const rows = db.prepare(`SELECT * FROM lead_assignments WHERE lead_id = ? ORDER BY created_at`).all(lead.id) as
      { previous_owner: string | null; new_owner: string }[];
    const last = rows[rows.length - 1];
    expect(last.previous_owner).toBe(sales.id);
    expect(last.new_owner).toBe(sales2.id);
  });

  it("round-robin : choisit le commercial disponible le moins chargé", () => {
    const sales2 = makeUser(db, "sales", "Sales 2");
    // sales a déjà un lead actif, sales2 aucun.
    makeLead(db, admin, { assigned_to: sales.id });
    db.prepare(`UPDATE profiles SET available_for_assignment = 0 WHERE id = ?`).run(admin.id);
    const picked = pickRoundRobinOwner(db);
    expect(picked).toBe(sales2.id);
  });

  it("round-robin désactivé : ne choisit personne", () => {
    db.prepare(`INSERT INTO app_settings (key, value, updated_at) VALUES ('round_robin_enabled', 'false', '')`).run();
    expect(pickRoundRobinOwner(db)).toBeNull();
  });
});

describe("premier contact", () => {
  it("enregistre le premier message et passe le lead en 'contacte'", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const r = markFirstMessageSent(db, sales, lead.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.status).toBe("contacte");
    const acts = db.prepare(`SELECT activity_type FROM lead_activities WHERE lead_id = ?`).all(lead.id) as { activity_type: string }[];
    expect(acts.some((a) => a.activity_type === "first_message_sent")).toBe(true);
  });

  it("refuse d'enregistrer deux fois le premier message (action déjà réalisée)", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    markFirstMessageSent(db, sales, lead.id);
    const again = markFirstMessageSent(db, sales, lead.id);
    expect(again.ok).toBe(false);
  });

  it("interdit 'contacte' sans activité de contact enregistrée", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const r = changeStatus(db, sales, lead.id, { target: "contacte" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("activité de contact");
  });
});

describe("règles du pipeline", () => {
  it("exige une date de relance pour 'a_relancer'", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    markFirstMessageSent(db, sales, lead.id);
    const noDate = changeStatus(db, sales, lead.id, { target: "a_relancer" });
    expect(noDate.ok).toBe(false);
    if (!noDate.ok) expect(noDate.error).toBe("Une date de relance est obligatoire.");
    const withDate = changeStatus(db, sales, lead.id, { target: "a_relancer", followUpDate: "2030-01-15" });
    expect(withDate.ok).toBe(true);
  });

  it("exige un motif pour 'non_qualifie' et un commentaire si motif 'Autre'", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    expect(changeStatus(db, sales, lead.id, { target: "non_qualifie" }).ok).toBe(false);
    expect(changeStatus(db, sales, lead.id, { target: "non_qualifie", reason: "Autre" }).ok).toBe(false);
    const ok = changeStatus(db, sales, lead.id, { target: "non_qualifie", reason: "Spam" });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.data.disqualification_reason).toBe("Spam");
  });

  it("exige un motif pour 'perdu'", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    expect(changeStatus(db, sales, lead.id, { target: "perdu" }).ok).toBe(false);
    expect(changeStatus(db, sales, lead.id, { target: "perdu", reason: "Projet annulé" }).ok).toBe(true);
  });

  it("enregistre chaque changement de statut dans l'historique (immuable)", () => {
    const lead = makeLead(db, admin);
    assignLead(db, admin, lead.id, sales.id);
    markFirstMessageSent(db, sales, lead.id);
    recordResponse(db, sales, lead.id);
    const acts = db
      .prepare(`SELECT * FROM lead_activities WHERE lead_id = ? AND activity_type = 'status_changed' ORDER BY created_at`)
      .all(lead.id) as { old_value: string; new_value: string }[];
    expect(acts.length).toBeGreaterThanOrEqual(3);
    expect(acts[0].old_value).toBe("nouveau");
    expect(acts[acts.length - 1].new_value).toBe("qualification");
  });

  it("le forçage admin exige une justification écrite", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const noJust = changeStatus(db, admin, lead.id, { target: "qualifie", force: true });
    expect(noJust.ok).toBe(false);
    const withJust = changeStatus(db, admin, lead.id, {
      target: "qualifie", force: true, forceJustification: "Client connu, qualification faite par téléphone.",
    });
    expect(withJust.ok).toBe(true);
    const acts = db.prepare(`SELECT * FROM lead_activities WHERE lead_id = ? AND activity_type = 'status_forced'`).all(lead.id);
    expect(acts).toHaveLength(1);
  });

  it("un commercial ne peut pas forcer une transition", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const r = changeStatus(db, sales, lead.id, {
      target: "qualifie", force: true, forceJustification: "essai",
    });
    expect(r.ok).toBe(false);
  });
});

describe("passage vers 'Prêt pour le guide'", () => {
  function qualifyFully(lead: { id: string }) {
    markFirstMessageSent(db, sales, lead.id);
    recordResponse(db, sales, lead.id);
    saveQualificationStep(db, sales, lead.id, {
      step: 4,
      qualification: {
        is_decision_maker: 1, need_matches_service: 1, location_confirmable: 1,
        project_appears_real: 1, deadline_is_reasonable: 1, premium_service_understood: 1,
        information_complete: 1, recommendation: "Qualifié",
      },
      project: { property_type: "Villa", city: "Rabat", has_exact_pin: 1 },
    });
    completeQualification(db, sales, lead.id);
    changeStatus(db, sales, lead.id, { target: "qualifie" });
  }

  it("refuse le passage si la qualification n'est pas terminée", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    markFirstMessageSent(db, sales, lead.id);
    recordResponse(db, sales, lead.id);
    saveQualificationStep(db, sales, lead.id, {
      step: 4,
      qualification: { recommendation: "Qualifié" },
      project: { property_type: "Villa", city: "Rabat", has_exact_pin: 1 },
    });
    // Recommandation présente mais qualification non terminée → 'qualifie' passe,
    // 'pret_guide' est refusé tant que completed_at est absent.
    changeStatus(db, sales, lead.id, { target: "qualifie" });
    const r = changeStatus(db, sales, lead.id, { target: "pret_guide" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("qualification");
  });

  it("refuse le passage si les informations minimales du projet manquent", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    markFirstMessageSent(db, sales, lead.id);
    recordResponse(db, sales, lead.id);
    saveQualificationStep(db, sales, lead.id, {
      step: 4,
      qualification: { recommendation: "Qualifié" },
      project: { property_type: "Villa" }, // ville et pin manquants
    });
    completeQualification(db, sales, lead.id);
    changeStatus(db, sales, lead.id, { target: "qualifie" });
    const r = changeStatus(db, sales, lead.id, { target: "pret_guide" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("obligatoires");
  });

  it("accepte le passage quand tout est complet", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    qualifyFully(lead);
    const r = changeStatus(db, sales, lead.id, { target: "pret_guide" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.status).toBe("pret_guide");
  });
});

describe("archivage et restauration", () => {
  it("l'admin restaure un lead archivé vers son statut précédent", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    changeStatus(db, admin, lead.id, { target: "archive" });
    const r = restoreLead(db, admin, lead.id);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.status).toBe("premier_contact");
  });

  it("un commercial ne peut pas restaurer", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    changeStatus(db, admin, lead.id, { target: "archive" });
    expect(restoreLead(db, sales, lead.id).ok).toBe(false);
  });
});
