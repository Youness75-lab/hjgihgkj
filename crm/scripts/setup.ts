/**
 * Installation en une commande : npm run setup
 * Crée .env si absent, applique les migrations et propose les données de démo.
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";

const root = path.resolve(__dirname, "..");
const envPath = path.join(root, ".env");

const [major] = process.versions.node.split(".").map(Number);
if (major < 20) {
  console.error(`Node.js ${process.versions.node} détecté — Node.js 20 ou plus récent est requis.`);
  console.error("Téléchargez-le sur https://nodejs.org puis relancez : npm run setup");
  process.exit(1);
}

if (!fs.existsSync(envPath)) {
  const example = fs.readFileSync(path.join(root, ".env.example"), "utf8");
  fs.writeFileSync(
    envPath,
    example.replace("SESSION_SECRET=changez-moi-en-production", `SESSION_SECRET=${randomBytes(32).toString("hex")}`),
  );
  console.log("✓ Fichier .env créé (secret de session généré automatiquement).");
} else {
  console.log("✓ Fichier .env déjà présent.");
}

execSync("npx tsx scripts/migrate.ts", { cwd: root, stdio: "inherit" });

if (!process.argv.includes("--no-seed")) {
  execSync("npx tsx scripts/seed-demo.ts", { cwd: root, stdio: "inherit" });
}

console.log("");
console.log("Installation terminée. Lancez maintenant :");
console.log("  npm run dev");
console.log("puis ouvrez http://localhost:3000 (connexion : admin@demo.crm / demo1234).");
