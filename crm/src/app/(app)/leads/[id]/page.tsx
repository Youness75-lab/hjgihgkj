import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getLead, getProjectDetails, getQualification } from "@/lib/services/leads";
import { getScoreForLead } from "@/lib/services/qualification";
import { activitiesForLead, teamMembers } from "@/lib/services/queries";
import { tasksForLead } from "@/lib/services/tasks";
import { notesForLead } from "@/lib/services/notes";
import { listQuickReplies } from "@/lib/services/quickReplies";
import { canEditLead } from "@/domain/permissions";
import { PRIORITY_LABELS, STATUS_LABELS, TASK_STATUS_LABELS } from "@/domain/constants";
import { Card, EmptyState, SectionTitle, StatusBadge } from "@/components/ui";
import { formatDate, formatDateTime, timeAgo, todayStr } from "@/lib/ui-helpers";
import { LeadWorkbench } from "./LeadWorkbench";
import { NotesSection } from "./NotesSection";

export const dynamic = "force-dynamic";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const db = getDb();
  const lead = getLead(db, id);
  if (!lead) notFound();

  const project = getProjectDetails(db, id) ?? null;
  const qualification = getQualification(db, id) ?? null;
  const score = getScoreForLead(db, id);
  const tasks = tasksForLead(db, id);
  const notes = notesForLead(db, id);
  const activities = activitiesForLead(db, id);
  const team = teamMembers(db);
  const quickReplies = listQuickReplies(db);
  const editable = user.role !== "viewer" && canEditLead(user, lead);
  const owner = team.find((m) => m.id === lead.assigned_to);
  const nameById = new Map(team.map((m) => [m.id, m.full_name]));
  const openTasks = tasks.filter((t) => t.status === "a_faire" || t.status === "en_cours");
  const today = todayStr();

  return (
    <div className="pb-24 md:pb-4">
      <Link href="/leads" className="mb-3 inline-block text-sm text-muted hover:text-ink">← Leads</Link>

      {/* En-tête */}
      <header className="mb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold">{lead.display_name}</h1>
            {lead.company_name && <p className="text-sm text-muted">{lead.company_name}</p>}
          </div>
          <StatusBadge status={lead.status} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm md:grid-cols-3">
          <div><dt className="text-xs text-faint">Responsable</dt><dd>{owner?.full_name ?? "Sans responsable"}</dd></div>
          <div><dt className="text-xs text-faint">WhatsApp</dt><dd className="font-mono text-[13px]">{lead.normalized_phone}</dd></div>
          <div><dt className="text-xs text-faint">Source</dt><dd>{lead.source}{lead.campaign ? ` · ${lead.campaign}` : ""}</dd></div>
          <div><dt className="text-xs text-faint">Créé le</dt><dd>{formatDate(lead.created_at)}</dd></div>
          <div><dt className="text-xs text-faint">Priorité</dt><dd>{PRIORITY_LABELS[lead.priority]}</dd></div>
          <div>
            <dt className="text-xs text-faint">Prochaine action</dt>
            <dd className={lead.next_action_at && lead.next_action_at < today ? "font-medium text-red" : ""}>
              {openTasks[0] ? `${openTasks[0].task_type} · ${formatDate(openTasks[0].due_date)}` : lead.next_action_at ? formatDate(lead.next_action_at) : "À définir"}
            </dd>
          </div>
        </dl>
        {lead.merged_into_id && (
          <p className="mt-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-muted">
            Ce lead a été fusionné dans <Link className="text-gold underline" href={`/leads/${lead.merged_into_id}`}>une autre fiche</Link>.
          </p>
        )}
      </header>

      {/* Actions principales (client) */}
      <LeadWorkbench
        lead={{
          id: lead.id,
          display_name: lead.display_name,
          status: lead.status,
          assigned_to: lead.assigned_to,
          normalized_phone: lead.normalized_phone,
          priority: lead.priority,
        }}
        editable={editable}
        isAdmin={user.role === "admin"}
        selfId={user.id}
        team={team.filter((m) => m.role !== "viewer").map((m) => ({ id: m.id, name: m.full_name, load: m.active_leads }))}
        quickReplies={quickReplies.map((q) => ({ id: q.id, title: q.title, category: q.category, content: q.content }))}
        qualificationComplete={Boolean(qualification?.completed_at)}
        hasFirstMessage={activities.some((a) => a.activity_type === "first_message_sent")}
      />

      {/* Qualification */}
      <section>
        <SectionTitle>Qualification</SectionTitle>
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-2xl font-semibold">
                {score.score}<span className="text-sm text-muted">/100</span>
              </p>
              <p className="text-sm text-gold">{score.levelLabel}</p>
              <p className="mt-1 text-xs text-faint">
                Score indicatif — la décision finale reste manuelle.
              </p>
            </div>
            {editable && (
              <Link
                href={`/leads/${lead.id}/qualification`}
                className="rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-black"
              >
                {qualification ? (qualification.completed_at ? "Revoir" : "Continuer") : "Démarrer"}
              </Link>
            )}
          </div>
          {qualification?.recommendation && (
            <p className="mt-2 text-sm">
              Recommandation : <span className="font-medium">{qualification.recommendation}</span>
              {qualification.completed_at && (
                <span className="text-muted"> — terminée le {formatDate(qualification.completed_at)}</span>
              )}
            </p>
          )}
          <div className="mt-3 grid gap-2 text-xs md:grid-cols-3">
            {score.positives.length > 0 && (
              <div>
                <p className="mb-1 font-medium text-green">Critères positifs</p>
                <ul className="space-y-0.5 text-muted">{score.positives.map((c) => <li key={c}>✓ {c}</li>)}</ul>
              </div>
            )}
            {score.missing.length > 0 && (
              <div>
                <p className="mb-1 font-medium text-orange">Informations manquantes</p>
                <ul className="space-y-0.5 text-muted">{score.missing.map((c) => <li key={c}>· {c}</li>)}</ul>
              </div>
            )}
            {score.risks.length > 0 && (
              <div>
                <p className="mb-1 font-medium text-red">Risques</p>
                <ul className="space-y-0.5 text-muted">{score.risks.map((c) => <li key={c}>⚠ {c}</li>)}</ul>
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* Motifs (si non qualifié / perdu) */}
      {(lead.disqualification_reason || lead.lost_reason) && (
        <section>
          <SectionTitle>Décision</SectionTitle>
          <Card className="border-red/30">
            {lead.disqualification_reason && (
              <p className="text-sm">
                Non qualifié — motif : <span className="font-medium">{lead.disqualification_reason}</span>
                {lead.disqualification_comment && <span className="text-muted"> ({lead.disqualification_comment})</span>}
              </p>
            )}
            {lead.lost_reason && (
              <p className="text-sm">
                Perdu — motif : <span className="font-medium">{lead.lost_reason}</span>
                {lead.lost_comment && <span className="text-muted"> ({lead.lost_comment})</span>}
              </p>
            )}
          </Card>
        </section>
      )}

      {/* Relances / actions */}
      <section>
        <SectionTitle count={openTasks.length}>Prochaines actions</SectionTitle>
        {tasks.length === 0 ? (
          <EmptyState message="Aucune action planifiée. Utilisez « Planifier une relance » ci-dessus." />
        ) : (
          <div className="space-y-2">
            {tasks.map((t) => {
              const overdue = (t.status === "a_faire" || t.status === "en_cours") && t.due_date < today;
              return (
                <Card key={t.id} className={overdue ? "border-red/40" : ""}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-medium">{t.title}</p>
                      <p className="text-xs text-muted">
                        {formatDate(t.due_date)}{t.due_time ? ` à ${t.due_time}` : ""} · {nameById.get(t.assigned_to ?? "") ?? "—"} ·{" "}
                        <span className={overdue ? "font-medium text-red" : t.status === "terminee" ? "text-green" : ""}>
                          {overdue ? "En retard" : TASK_STATUS_LABELS[t.status]}
                        </span>
                      </p>
                      {t.note && <p className="mt-1 text-xs text-muted">{t.note}</p>}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Informations projet */}
      <section>
        <SectionTitle>Informations du projet</SectionTitle>
        {project ? (
          <Card>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm md:grid-cols-3">
              <div><dt className="text-xs text-faint">Type de bien</dt><dd>{project.property_type ?? "—"}</dd></div>
              <div><dt className="text-xs text-faint">Ville</dt><dd>{project.city ?? "—"}</dd></div>
              <div><dt className="text-xs text-faint">Zone</dt><dd>{project.area ?? "—"}</dd></div>
              <div><dt className="text-xs text-faint">État du projet</dt><dd>{project.project_status ?? "—"}</dd></div>
              <div><dt className="text-xs text-faint">Pin exact</dt><dd>{project.has_exact_pin == null ? "—" : project.has_exact_pin ? "Oui" : "Non"}</dd></div>
              <div><dt className="text-xs text-faint">Objectif</dt><dd>{project.primary_goal ?? "—"}</dd></div>
              <div><dt className="text-xs text-faint">Langue</dt><dd>{project.preferred_language ?? "—"}</dd></div>
              <div><dt className="text-xs text-faint">Délai souhaité</dt><dd>{project.desired_deadline ? formatDate(project.desired_deadline) : "—"}</dd></div>
              <div><dt className="text-xs text-faint">Intégration 3D</dt><dd>{project.wants_3d == null ? "—" : project.wants_3d ? "Oui" : "Non"}</dd></div>
            </dl>
          </Card>
        ) : (
          <EmptyState message="Les informations du projet seront remplies pendant la qualification." />
        )}
      </section>

      {/* Notes internes (client) */}
      <section>
        <SectionTitle count={notes.length}>Notes internes</SectionTitle>
        <NotesSection
          leadId={lead.id}
          editable={editable}
          selfId={user.id}
          isAdmin={user.role === "admin"}
          team={team.map((m) => ({ id: m.id, name: m.full_name }))}
          notes={notes.map((n) => ({
            id: n.id, content: n.content, pinned: n.pinned === 1,
            author: nameById.get(n.created_by) ?? "—",
            createdBy: n.created_by,
            createdAt: n.created_at, edited: Boolean(n.edited_at),
            mentioned: n.mentioned_user_id ? nameById.get(n.mentioned_user_id) ?? null : null,
          }))}
        />
      </section>

      {/* Historique */}
      <section>
        <SectionTitle count={activities.length}>Historique</SectionTitle>
        <Card>
          <ol className="space-y-3">
            {activities.map((a) => (
              <li key={a.id} className="border-b border-border/50 pb-2 text-sm last:border-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-medium">{a.title}</p>
                  <time className="shrink-0 text-xs text-faint" title={a.created_at}>{timeAgo(a.created_at)}</time>
                </div>
                <p className="text-xs text-muted">
                  {a.user_name ?? "Système"}
                  {a.old_value && a.new_value && a.activity_type.startsWith("status") && (
                    <> — {STATUS_LABELS[a.old_value as keyof typeof STATUS_LABELS] ?? a.old_value} → {STATUS_LABELS[a.new_value as keyof typeof STATUS_LABELS] ?? a.new_value}</>
                  )}
                  {(a.activity_type === "assigned" || a.activity_type === "reassigned") && (
                    <> — {a.old_value ? `${nameById.get(a.old_value) ?? "?"} → ` : ""}{nameById.get(a.new_value ?? "") ?? "?"}</>
                  )}
                </p>
                {a.description && <p className="mt-0.5 text-xs text-muted">{a.description}</p>}
                <p className="text-[11px] text-faint">{formatDateTime(a.created_at)}</p>
              </li>
            ))}
          </ol>
        </Card>
      </section>
    </div>
  );
}
