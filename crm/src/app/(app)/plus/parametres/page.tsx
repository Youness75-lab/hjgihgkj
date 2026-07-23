import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSetting } from "@/lib/services/team";
import { Card, EmptyState } from "@/components/ui";
import { RoundRobinToggle } from "./RoundRobinToggle";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") {
    return <EmptyState message="Vous n'avez pas l'autorisation d'effectuer cette action." />;
  }
  const db = getDb();
  const roundRobin = getSetting(db, "round_robin_enabled") !== "false";
  const demoLeads = (db.prepare(`SELECT COUNT(*) AS n FROM leads WHERE is_demo = 1`).get() as { n: number }).n;

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Paramètres</h1>
      <div className="space-y-3">
        <Card>
          <RoundRobinToggle enabled={roundRobin} />
        </Card>
        <Card>
          <p className="text-sm font-medium">Intégration WhatsApp</p>
          <p className="mt-1 text-sm text-muted">
            Aucune API WhatsApp Business n&apos;est configurée. Le CRM utilise des liens wa.me avec
            messages préremplis et une confirmation manuelle d&apos;envoi. L&apos;architecture est prête
            pour brancher la WhatsApp Business Platform plus tard (voir le README).
          </p>
        </Card>
        <Card>
          <p className="text-sm font-medium">Données de démonstration</p>
          <p className="mt-1 text-sm text-muted">
            {demoLeads > 0
              ? `${demoLeads} leads de démonstration présents dans la base.`
              : "Aucune donnée de démonstration."}{" "}
            Gestion via la ligne de commande : <code className="rounded bg-surface-2 px-1">npm run db:seed</code> /{" "}
            <code className="rounded bg-surface-2 px-1">npm run db:seed:remove</code>.
          </p>
        </Card>
      </div>
    </div>
  );
}
