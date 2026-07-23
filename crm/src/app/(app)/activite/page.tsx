import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { recentActivities, tasksForToday } from "@/lib/services/queries";
import { Card, EmptyState, SectionTitle } from "@/components/ui";
import { formatDate, formatDateTime, todayStr } from "@/lib/ui-helpers";
import { TaskDoneButton } from "./TaskDoneButton";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = getDb();
  const activities = recentActivities(db, 60);
  const myTasks = tasksForToday(db, user.role === "viewer" ? null : user.id);
  const today = todayStr();

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Activité</h1>

      <SectionTitle count={myTasks.length}>
        {user.role === "viewer" ? "Actions du jour (équipe)" : "Mes actions du jour et en retard"}
      </SectionTitle>
      {myTasks.length === 0 ? (
        <EmptyState message="Aucune action à réaliser aujourd'hui." />
      ) : (
        <div className="space-y-2">
          {myTasks.map((t) => {
            const overdue = t.due_date < today;
            return (
              <Card key={t.id} className={overdue ? "border-red/40" : "border-orange/40"}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <Link href={`/leads/${t.lead_id}`} className="font-medium hover:text-gold">{t.lead_name}</Link>
                    <p className="text-xs text-muted">
                      {t.task_type} · {formatDate(t.due_date)}{t.due_time ? ` à ${t.due_time}` : ""} ·{" "}
                      <span className={overdue ? "font-medium text-red" : "text-orange"}>
                        {overdue ? "En retard" : "Aujourd'hui"}
                      </span>
                    </p>
                  </div>
                  {user.role !== "viewer" && <TaskDoneButton taskId={t.id} />}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <SectionTitle>Activité récente de l&apos;équipe</SectionTitle>
      {activities.length === 0 ? (
        <EmptyState message="Aucune activité pour le moment." />
      ) : (
        <Card>
          <ol className="space-y-2">
            {activities.map((a) => (
              <li key={a.id} className="border-b border-border/50 pb-2 text-sm last:border-0">
                <div className="flex items-baseline justify-between gap-2">
                  <p>
                    <span className="text-muted">{a.user_name ?? "Système"}</span> — {a.title}{" "}
                    <Link href={`/leads/${a.lead_id}`} className="font-medium hover:text-gold">{a.lead_name}</Link>
                  </p>
                  <time className="shrink-0 text-xs text-faint">{formatDateTime(a.created_at)}</time>
                </div>
                {a.description && <p className="text-xs text-muted">{a.description}</p>}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
