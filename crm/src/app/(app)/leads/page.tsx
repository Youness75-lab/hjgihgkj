import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listLeads, teamMembers, type LeadFilters } from "@/lib/services/queries";
import { LeadCard } from "@/components/LeadCard";
import { EmptyState } from "@/components/ui";
import { PIPELINE_ORDER, STATUS_LABELS } from "@/domain/constants";
import { Kanban } from "@/components/Kanban";
import { SavedViews } from "@/components/SavedViews";

export const dynamic = "force-dynamic";

type Search = Record<string, string | undefined>;

function buildQuery(current: Search, patch: Search): string {
  const merged = { ...current, ...patch };
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v) params.set(k, v);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const db = getDb();

  const filters: LeadFilters = {
    status: sp.statut,
    assigned_to: sp.responsable === "moi" ? user.id : sp.responsable,
    source: sp.source,
    campaign: sp.campagne,
    city: sp.ville,
    search: sp.q,
    overdue: sp.retard === "1",
    unassigned: sp.sans_responsable === "1",
    inactive_hours: sp.sans_activite ? Number(sp.sans_activite) : undefined,
    sort: (sp.tri as LeadFilters["sort"]) ?? "recent",
    include_archived: sp.statut === "archive",
  };
  const leads = listLeads(db, filters);
  const team = teamMembers(db);
  const views = db
    .prepare(`SELECT * FROM saved_views WHERE user_id = ? ORDER BY created_at`)
    .all(user.id) as { id: string; name: string; filters: string }[];
  const isPipeline = sp.vue === "pipeline";

  const chips: { label: string; patch: Search; active: boolean }[] = [
    { label: "Tous", patch: { statut: undefined, retard: undefined, sans_responsable: undefined, responsable: undefined, sans_activite: undefined }, active: !sp.statut && !sp.retard && !sp.sans_responsable && !sp.responsable && !sp.sans_activite },
    { label: "Mes leads", patch: { responsable: "moi" }, active: sp.responsable === "moi" },
    { label: "En retard", patch: { retard: "1" }, active: sp.retard === "1" },
    { label: "Sans responsable", patch: { sans_responsable: "1" }, active: sp.sans_responsable === "1" },
    { label: "Sans activité 24 h", patch: { sans_activite: "24" }, active: sp.sans_activite === "24" },
    ...PIPELINE_ORDER.map((s) => ({
      label: STATUS_LABELS[s],
      patch: { statut: sp.statut === s ? undefined : s } as Search,
      active: sp.statut === s,
    })),
  ];

  return (
    <div>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Leads</h1>
        <div className="hidden gap-1 md:flex">
          <Link
            href={buildQuery(sp, { vue: undefined })}
            className={`rounded-lg px-3 py-1.5 text-sm ${!isPipeline ? "bg-surface-3 text-gold" : "text-muted hover:text-ink"}`}
          >
            Liste
          </Link>
          <Link
            href={buildQuery(sp, { vue: "pipeline" })}
            className={`rounded-lg px-3 py-1.5 text-sm ${isPipeline ? "bg-surface-3 text-gold" : "text-muted hover:text-ink"}`}
          >
            Pipeline
          </Link>
        </div>
      </header>

      <form method="GET" className="mb-3 flex gap-2">
        {Object.entries(sp)
          .filter(([k, v]) => k !== "q" && v)
          .map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
        <input
          type="search"
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Rechercher un nom, numéro, e-mail…"
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base outline-none focus:border-gold placeholder:text-faint"
        />
        <button type="submit" className="rounded-lg border border-border-strong bg-surface-2 px-4 text-sm">
          OK
        </button>
      </form>

      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filtres rapides">
        {chips.map((chip) => (
          <Link
            key={chip.label}
            href={buildQuery(sp, chip.patch)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              chip.active
                ? "border-gold/50 bg-gold/15 text-gold"
                : "border-border bg-surface text-muted hover:text-ink"
            }`}
          >
            {chip.label}
          </Link>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <form method="GET" className="flex items-center gap-2">
          {Object.entries(sp)
            .filter(([k, v]) => k !== "tri" && v)
            .map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
          <label htmlFor="tri" className="text-xs text-muted">Trier :</label>
          <select
            id="tri"
            name="tri"
            defaultValue={sp.tri ?? "recent"}
            className="rounded-lg border border-border bg-surface px-2 py-1.5 text-xs"
          >
            <option value="recent">Plus récents</option>
            <option value="oldest">Plus anciens</option>
            <option value="next_action">Prochaine action</option>
            <option value="priority">Priorité</option>
            <option value="last_activity">Dernière activité</option>
            <option value="score">Score de qualification</option>
          </select>
          <button type="submit" className="rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-xs">
            Appliquer
          </button>
        </form>
        <div className="ml-auto">
          <SavedViews views={views} currentQuery={buildQuery(sp, {})} />
        </div>
      </div>

      {isPipeline ? (
        <div className="hidden md:block">
          <Kanban leads={leads} isAdmin={user.role === "admin"} canEdit={user.role !== "viewer"} />
        </div>
      ) : null}

      <div className={isPipeline ? "md:hidden" : ""}>
        {leads.length === 0 ? (
          <EmptyState message="Aucun lead ne correspond à ces critères." />
        ) : (
          <div className="space-y-2">
            {leads.map((l) => (
              <LeadCard key={l.id} lead={l} />
            ))}
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-faint">
        {leads.length} lead{leads.length > 1 ? "s" : ""} affiché{leads.length > 1 ? "s" : ""}
        {team.length > 0 && ` · ${team.length} membres dans l'équipe`}
      </p>
    </div>
  );
}
