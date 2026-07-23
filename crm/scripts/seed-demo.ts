/**
 * Données de démonstration, toutes marquées is_demo = 1.
 * Usage :
 *   npm run db:seed           — crée les comptes et leads de démo
 *   npm run db:seed:remove    — supprime toutes les données de démo
 */
import { getDb, now } from "../src/lib/db";
import { newId } from "../src/lib/id";
import { hashPassword } from "../src/lib/password";
import type { Profile } from "../src/domain/types";
import { createLead, assignLead, markFirstMessageSent, recordResponse, changeStatus } from "../src/lib/services/leads";
import { saveQualificationStep, completeQualification } from "../src/lib/services/qualification";
import { createTask } from "../src/lib/services/tasks";
import { addNote } from "../src/lib/services/notes";
import { seedDefaultsIfEmpty } from "../src/lib/services/quickReplies";

const db = getDb();

if (process.argv.includes("--remove")) {
  const removed = db.transaction(() => {
    db.prepare(`DELETE FROM leads WHERE is_demo = 1`).run(); // cascade sur détails, notes, tâches, activités
    db.prepare(`DELETE FROM profiles WHERE is_demo = 1`).run();
  });
  removed();
  console.log("Données de démonstration supprimées.");
  process.exit(0);
}

function ensureUser(name: string, email: string, role: "admin" | "sales" | "viewer"): Profile {
  const existing = db.prepare(`SELECT * FROM profiles WHERE lower(email) = ?`).get(email) as Profile | undefined;
  if (existing) return existing;
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, phone, role, active, available_for_assignment, password_hash, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, NULL, ?, 1, 1, ?, 1, ?, ?)`,
  ).run(id, name, email, role, hashPassword("demo1234"), ts, ts);
  return db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(id) as Profile;
}

const admin = ensureUser("Demo Admin", "admin@demo.crm", "admin");
const sales1 = ensureUser("Demo Commercial 1", "sales1@demo.crm", "sales");
const sales2 = ensureUser("Demo Commercial 2", "sales2@demo.crm", "sales");
ensureUser("Demo Manager", "manager@demo.crm", "viewer");

seedDefaultsIfEmpty(db);

const today = new Date().toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);
const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);

function mustCreate(input: Parameters<typeof createLead>[2]) {
  const r = createLead(db, admin, { ...input, is_demo: true });
  if (!r.ok) throw new Error(`Seed : ${r.error}`);
  return r.data;
}

const existingDemo = (db.prepare(`SELECT COUNT(*) AS n FROM leads WHERE is_demo = 1`).get() as { n: number }).n;
if (existingDemo > 0) {
  console.log("Des leads de démonstration existent déjà. Lancez d'abord : npm run db:seed:remove");
  process.exit(0);
}

// 1. Nouveau lead Meta Ads, sans responsable
mustCreate({
  display_name: "Karim Bennani", whatsapp_number: "0612345601", country_code: "+212",
  contact_type: "Agent immobilier", source: "Meta Ads", campaign: "Villas Casablanca T3",
  initial_note: "A vu la pub des villas, demande le prix directement.",
});

// 2. Premier contact à envoyer (attribué)
const l2 = mustCreate({
  display_name: "Agence Atlas Immo", company_name: "Atlas Immo", whatsapp_number: "0612345602",
  country_code: "+212", contact_type: "Agence", source: "Instagram", campaign: "Reels Mars",
});
assignLead(db, admin, l2.id, sales1.id);

// 3. En attente de réponse (contacté)
const l3 = mustCreate({
  display_name: "Youssef El Fassi", whatsapp_number: "0612345603", country_code: "+212",
  contact_type: "Promoteur", source: "Meta Ads", campaign: "Résidence Marrakech",
});
assignLead(db, admin, l3.id, sales1.id);
markFirstMessageSent(db, sales1, l3.id);

// 4. Qualification en cours
const l4 = mustCreate({
  display_name: "Salma Idrissi", company_name: "Idrissi Développement", whatsapp_number: "0612345604",
  country_code: "+212", contact_type: "Promoteur", source: "WhatsApp organique",
});
assignLead(db, admin, l4.id, sales2.id);
markFirstMessageSent(db, sales2, l4.id);
recordResponse(db, sales2, l4.id);
saveQualificationStep(db, sales2, l4.id, {
  step: 2,
  qualification: { contact_role: "Directrice commerciale", represents_company: 1, is_decision_maker: 1 },
  project: { property_type: "Résidence", city: "Tanger", project_status: "En construction" },
});

// 5. À relancer aujourd'hui
const l5 = mustCreate({
  display_name: "Omar Chraibi", whatsapp_number: "0612345605", country_code: "+212",
  contact_type: "Propriétaire", source: "Facebook",
});
assignLead(db, admin, l5.id, sales1.id);
markFirstMessageSent(db, sales1, l5.id);
changeStatus(db, sales1, l5.id, { target: "a_relancer", followUpDate: today });

// 6. Relance en retard
const l6 = mustCreate({
  display_name: "Nadia Berrada", whatsapp_number: "0612345606", country_code: "+212",
  contact_type: "Agent immobilier", source: "Meta Ads", campaign: "Terrains Bouskoura",
});
assignLead(db, admin, l6.id, sales2.id);
markFirstMessageSent(db, sales2, l6.id);
changeStatus(db, sales2, l6.id, { target: "a_relancer", followUpDate: yesterday });

// 7. Lead qualifié
const l7 = mustCreate({
  display_name: "Groupe Riad Invest", company_name: "Riad Invest", whatsapp_number: "0612345607",
  country_code: "+212", contact_type: "Promoteur", source: "Recommandation",
});
assignLead(db, admin, l7.id, sales1.id);
markFirstMessageSent(db, sales1, l7.id);
recordResponse(db, sales1, l7.id);
saveQualificationStep(db, sales1, l7.id, {
  step: 4,
  qualification: {
    contact_role: "Gérant", represents_company: 1, is_decision_maker: 1,
    need_matches_service: 1, location_confirmable: 1, project_appears_real: 1,
    deadline_is_reasonable: 1, premium_service_understood: 1, information_complete: 1,
    recommendation: "Fortement qualifié",
  },
  project: {
    property_type: "Hôtel", city: "Marrakech", area: "Palmeraie", project_status: "Construit",
    has_exact_pin: 1, primary_goal: "Attirer des investisseurs", desired_deadline: tomorrow,
    has_photos: 1, has_3d_renders: 1, wants_3d: 1, preferred_language: "Français",
    distribution_channels: JSON.stringify(["Instagram", "Présentation client"]),
  },
});
completeQualification(db, sales1, l7.id);
changeStatus(db, sales1, l7.id, { target: "qualifie" });

// 8. Lead prêt pour le guide
const l8 = mustCreate({
  display_name: "Sofia Alaoui", company_name: "Alaoui Estates", whatsapp_number: "0612345608",
  country_code: "+212", contact_type: "Agence", source: "Meta Ads", campaign: "Luxe Rabat",
});
assignLead(db, admin, l8.id, sales2.id);
markFirstMessageSent(db, sales2, l8.id);
recordResponse(db, sales2, l8.id);
saveQualificationStep(db, sales2, l8.id, {
  step: 4,
  qualification: {
    contact_role: "Fondatrice", represents_company: 1, is_decision_maker: 1,
    need_matches_service: 1, location_confirmable: 1, project_appears_real: 1,
    deadline_is_reasonable: 1, premium_service_understood: 1, information_complete: 1,
    recommendation: "Fortement qualifié",
  },
  project: {
    property_type: "Villa", city: "Rabat", area: "Souissi", project_status: "Construit",
    has_exact_pin: 1, primary_goal: "Promouvoir un bien", desired_deadline: tomorrow,
    has_photos: 1, has_videos: 1, preferred_language: "Français",
    distribution_channels: JSON.stringify(["Instagram", "Publicité payante"]),
  },
});
completeQualification(db, sales2, l8.id);
changeStatus(db, sales2, l8.id, { target: "qualifie" });
changeStatus(db, sales2, l8.id, { target: "pret_guide" });

// 9. Non qualifié avec motif
const l9 = mustCreate({
  display_name: "Contact anonyme", whatsapp_number: "0612345609", country_code: "+212",
  contact_type: "Autre", source: "Facebook",
});
assignLead(db, admin, l9.id, sales1.id);
changeStatus(db, sales1, l9.id, { target: "non_qualifie", reason: "Aucun projet réel" });

// 10. Doublon potentiel (même numéro que Karim, forcé pour la démo)
mustCreate({
  display_name: "K. Bennani (doublon)", whatsapp_number: "0612345601", country_code: "+212",
  contact_type: "Agent immobilier", source: "WhatsApp organique", force: true,
});

// Note et relance supplémentaires
addNote(db, sales1, l7.id, "Très bon contact, projet sérieux. Prévoir un appel avant l'envoi du guide.");
createTask(db, sales1, { leadId: l7.id, taskType: "Préparer pour le guide", dueDate: tomorrow });

console.log("Données de démonstration créées.");
console.log("Comptes (mot de passe : demo1234) :");
console.log("  admin@demo.crm    — Administrateur");
console.log("  sales1@demo.crm   — Commercial");
console.log("  sales2@demo.crm   — Commercial");
console.log("  manager@demo.crm  — Observateur");
