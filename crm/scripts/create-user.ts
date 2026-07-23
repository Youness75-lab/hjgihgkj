/**
 * Crée un utilisateur depuis la ligne de commande.
 * Usage : npm run db:create-user -- "Nom Complet" email@exemple.com motdepasse admin|sales|viewer
 */
import { getDb, now } from "../src/lib/db";
import { newId } from "../src/lib/id";
import { hashPassword } from "../src/lib/password";

const [name, email, password, role] = process.argv.slice(2);
if (!name || !email || !password || !["admin", "sales", "viewer"].includes(role)) {
  console.error('Usage : npm run db:create-user -- "Nom Complet" email@exemple.com motdepasse admin|sales|viewer');
  process.exit(1);
}
if (password.length < 8) {
  console.error("Le mot de passe doit contenir au moins 8 caractères.");
  process.exit(1);
}
const db = getDb();
const existing = db.prepare(`SELECT 1 FROM profiles WHERE lower(email) = lower(?)`).get(email);
if (existing) {
  console.error("Un compte existe déjà avec cet e-mail.");
  process.exit(1);
}
const ts = now();
db.prepare(
  `INSERT INTO profiles (id, full_name, email, phone, role, active, available_for_assignment, password_hash, is_demo, created_at, updated_at)
   VALUES (?, ?, ?, NULL, ?, 1, 1, ?, 0, ?, ?)`,
).run(newId(), name, email.toLowerCase(), role, hashPassword(password), ts, ts);
console.log(`Utilisateur ${email} créé avec le rôle ${role}.`);
