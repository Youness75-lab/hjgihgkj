import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { todayScreen } from "@/lib/services/queries";
import { LeadCard } from "@/components/LeadCard";
import { EmptyState, SectionTitle } from "@/components/ui";
import { formatDateTime } from "@/lib/ui-helpers";
import type { LeadWithOwner } from "@/lib/services/queries";

export const dynamic = "force-dynamic";

function Section({ title, leads, empty }: { title: string; leads: LeadWithOwner[]; empty?: string }) {
  if (leads.length === 0 && !empty) return null;
  return (
    <section>
      <SectionTitle count={leads.length}>{title}</SectionTitle>
      {leads.length === 0 ? (
        <EmptyState message={empty!} />
      ) : (
        <div className="space-y-2">
          {leads.map((l) => (
            <LeadCard key={l.id} lead={l} />
          ))}
        </div>
      )}
    </section>
  );
}

export default async function TodayPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const data = todayScreen(getDb(), user);

  const nothingToDo =
    data.urgentNoReply.length + data.toAssign.length + data.firstContact.length +
    data.overdueFollowUps.length + data.todayFollowUps.length + data.qualifying.length === 0;

  return (
    <div>
      <header className="mb-4">
        <h1 className="text-2xl font-semibold">Aujourd&apos;hui</h1>
        <p className="text-sm text-muted">
          {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
        </p>
      </header>

      {nothingToDo && <EmptyState message="Aucun lead à traiter pour le moment." />}

      <Section title="Urgents sans réponse" leads={data.urgentNoReply} />
      <Section title="Nouveaux leads à attribuer" leads={data.toAssign} />
      <Section title="Premiers contacts à envoyer" leads={data.firstContact} />
      <Section title="Relances en retard" leads={data.overdueFollowUps} />
      <Section title="Relances prévues aujourd'hui" leads={data.todayFollowUps} />
      <Section title="Qualifications à terminer" leads={data.qualifying} />
      <Section title="Prêts pour le guide" leads={data.readyForGuide} />

      <section>
        <SectionTitle>Activité récente</SectionTitle>
        {data.recentActivity.length === 0 ? (
          <EmptyState message="Aucune activité pour le moment." />
        ) : (
          <ul className="space-y-1 rounded-card border border-border bg-surface p-3">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="flex items-baseline gap-2 border-b border-border/50 py-1.5 text-sm last:border-0">
                <span className="shrink-0 text-xs text-faint">{formatDateTime(a.created_at)}</span>
                <span className="min-w-0">
                  <span className="text-muted">{a.user_name ?? "Système"}</span>{" "}
                  <span>{a.title.toLowerCase()}</span>{" "}
                  <span className="font-medium">{a.lead_name}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
