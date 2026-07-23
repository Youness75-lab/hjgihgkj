import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { dashboardStats, teamMembers } from "@/lib/services/queries";
import { hasCapability } from "@/domain/permissions";
import { Card, EmptyState } from "@/components/ui";
import { SOURCES } from "@/domain/constants";

export const dynamic = "force-dynamic";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const db = getDb();

  const canView = hasCapability(user.role, "stats.view") || user.role === "sales";
  if (!canView) {
    return <EmptyState message="Vous n'avez pas l'autorisation d'effectuer cette action." />;
  }

  const stats = dashboardStats(db, {
    from: sp.du,
    to: sp.au,
    assigned_to: sp.commercial,
    source: sp.source,
    campaign: sp.campagne,
  });
  const team = teamMembers(db);

  const kpis: { label: string; value: string | number; tone?: "red" | "orange" | "green" }[] = [
    { label: "Nouveaux aujourd'hui", value: stats.newToday },
    { label: "Nouveaux cette semaine", value: stats.newThisWeek },
    { label: "Sans responsable", value: stats.unassigned, tone: stats.unassigned > 0 ? "orange" : undefined },
    { label: "Sans premier contact", value: stats.noFirstContact },
    { label: "En attente de réponse", value: stats.awaitingReply },
    { label: "Relances en retard", value: stats.overdueFollowUps, tone: stats.overdueFollowUps > 0 ? "red" : undefined },
    { label: "Qualifications en cours", value: stats.qualifying },
    { label: "Qualifiés", value: stats.qualified, tone: "green" },
    { label: "Prêts pour le guide", value: stats.readyForGuide, tone: "green" },
    { label: "Non qualifiés", value: stats.disqualified },
    { label: "Délai moyen 1er contact", value: stats.avgHoursToFirstContact == null ? "—" : `${stats.avgHoursToFirstContact} h` },
    { label: "Taux de qualification", value: stats.qualificationRate == null ? "—" : `${stats.qualificationRate} %` },
  ];

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Statistiques</h1>

      <form method="GET" className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-5">
        <input type="date" name="du" defaultValue={sp.du} aria-label="Du" className="rounded-lg border border-border bg-surface px-2 py-2 text-sm" />
        <input type="date" name="au" defaultValue={sp.au} aria-label="Au" className="rounded-lg border border-border bg-surface px-2 py-2 text-sm" />
        <select name="commercial" defaultValue={sp.commercial ?? ""} aria-label="Commercial" className="rounded-lg border border-border bg-surface px-2 py-2 text-sm">
          <option value="">Tous les commerciaux</option>
          {team.filter((m) => m.role !== "viewer").map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
        </select>
        <select name="source" defaultValue={sp.source ?? ""} aria-label="Source" className="rounded-lg border border-border bg-surface px-2 py-2 text-sm">
          <option value="">Toutes les sources</option>
          {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button type="submit" className="rounded-lg border border-border-strong bg-surface-2 px-3 py-2 text-sm">
          Filtrer
        </button>
      </form>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="text-center">
            <p className={`text-2xl font-semibold ${k.tone === "red" ? "text-red" : k.tone === "orange" ? "text-orange" : k.tone === "green" ? "text-green" : ""}`}>
              {k.value}
            </p>
            <p className="mt-1 text-xs text-muted">{k.label}</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Breakdown title="Leads par source" rows={stats.bySource.map((r) => [r.source, r.count])} />
        <Breakdown title="Leads par campagne" rows={stats.byCampaign.map((r) => [r.campaign, r.count])} />
        <Breakdown title="Leads par commercial" rows={stats.byOwner.map((r) => [r.owner, r.count])} />
      </div>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <Card>
      <p className="mb-2 text-sm font-semibold">{title}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Aucune donnée pour cette période.</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map(([label, n]) => (
            <li key={label} className="text-sm">
              <div className="flex justify-between text-xs">
                <span className="truncate text-muted">{label}</span>
                <span className="font-medium">{n}</span>
              </div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-gold/70" style={{ width: `${(n / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
