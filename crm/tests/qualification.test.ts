import { beforeEach, describe, expect, it } from "vitest";
import type Database from "better-sqlite3";
import { makeLead, makeUser, testDb } from "./helpers";
import { markFirstMessageSent, recordResponse, getQualification } from "@/lib/services/leads";
import {
  completeQualification, saveQualificationStep, startQualification,
} from "@/lib/services/qualification";
import { computeScore } from "@/domain/scoring";
import type { Profile } from "@/domain/types";

let db: Database.Database;
let admin: Profile;
let sales: Profile;

beforeEach(() => {
  db = testDb();
  admin = makeUser(db, "admin");
  sales = makeUser(db, "sales");
});

describe("démarrage de la qualification", () => {
  it("crée la qualification et l'activité correspondante (idempotent)", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const r1 = startQualification(db, sales, lead.id);
    expect(r1.ok).toBe(true);
    const r2 = startQualification(db, sales, lead.id);
    expect(r2.ok).toBe(true);
    const acts = db
      .prepare(`SELECT * FROM lead_activities WHERE lead_id = ? AND activity_type = 'qualification_started'`)
      .all(lead.id);
    expect(acts).toHaveLength(1);
  });
});

describe("sauvegarde progressive", () => {
  it("conserve les réponses étape par étape et met à jour l'étape courante", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    saveQualificationStep(db, sales, lead.id, {
      step: 2,
      qualification: { contact_role: "Gérant", is_decision_maker: 1 },
    });
    saveQualificationStep(db, sales, lead.id, {
      step: 3,
      project: { property_type: "Terrain", city: "Agadir" },
    });
    const q = getQualification(db, lead.id)!;
    expect(q.contact_role).toBe("Gérant");
    expect(q.is_decision_maker).toBe(1);
    expect(q.current_step).toBe(3);
    const p = db.prepare(`SELECT * FROM lead_project_details WHERE lead_id = ?`).get(lead.id) as { city: string };
    expect(p.city).toBe("Agadir");
  });

  it("recalcule le score du lead à chaque sauvegarde", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    const r = saveQualificationStep(db, sales, lead.id, {
      step: 4,
      qualification: { need_matches_service: 1, is_decision_maker: 1 },
      project: { has_exact_pin: 1, property_type: "Villa" },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.score).toBeGreaterThan(0);
    const row = db.prepare(`SELECT qualification_score FROM leads WHERE id = ?`).get(lead.id) as { qualification_score: number };
    expect(row.qualification_score).toBe(r.data.score);
  });
});

describe("calcul du score", () => {
  it("donne 100 quand tous les critères sont remplis", () => {
    const r = computeScore(
      {
        need_matches_service: 1, is_decision_maker: 1, deadline_is_reasonable: 1,
        premium_service_understood: 1, information_complete: 1, location_confirmable: 1,
        project_appears_real: 1,
      },
      {
        has_exact_pin: 1, property_type: "Villa", primary_goal: "Promouvoir un bien",
        desired_deadline: "2030-01-01", has_photos: 1,
      },
    );
    expect(r.score).toBe(100);
    expect(r.level).toBe("priorite_elevee");
    expect(r.missing).toHaveLength(0);
  });

  it("liste les informations manquantes et les risques sans décider", () => {
    const r = computeScore(
      { project_appears_real: 0, is_decision_maker: 0 },
      null,
    );
    expect(r.score).toBeLessThan(35);
    expect(r.level).toBe("faible_priorite");
    expect(r.missing.length).toBeGreaterThan(0);
    expect(r.risks).toContain("Le projet ne semble pas réel.");
    expect(r.risks).toContain("Le prospect n'est pas décisionnaire.");
  });

  it("score vide = 0, niveau faible priorité", () => {
    const r = computeScore(null, null);
    expect(r.score).toBe(0);
    expect(r.level).toBe("faible_priorite");
  });
});

describe("validation de la qualification", () => {
  it("refuse de terminer sans recommandation finale", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    startQualification(db, sales, lead.id);
    const r = completeQualification(db, sales, lead.id);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("recommandation");
  });

  it("termine la qualification et journalise le score et la décision", () => {
    const lead = makeLead(db, admin, { assigned_to: sales.id });
    markFirstMessageSent(db, sales, lead.id);
    recordResponse(db, sales, lead.id);
    saveQualificationStep(db, sales, lead.id, {
      step: 4,
      qualification: { recommendation: "Fortement qualifié", need_matches_service: 1 },
      project: { property_type: "Hôtel", city: "Fès", has_exact_pin: 1 },
    });
    const r = completeQualification(db, sales, lead.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.completed_at).toBeTruthy();
    expect(r.data.completed_by).toBe(sales.id);
    const acts = db
      .prepare(`SELECT * FROM lead_activities WHERE lead_id = ? AND activity_type = 'qualification_completed'`)
      .all(lead.id) as { description: string }[];
    expect(acts).toHaveLength(1);
    expect(acts[0].description).toContain("Score");
    expect(acts[0].description).toContain("Fortement qualifié");
  });
});
