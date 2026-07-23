import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notificationsFor } from "@/lib/services/queries";
import { Card, EmptyState } from "@/components/ui";
import { formatDateTime } from "@/lib/ui-helpers";
import { MarkAllRead } from "./MarkAllRead";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const notifications = notificationsFor(getDb(), user.id);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Notifications</h1>
        {notifications.some((n) => !n.read_at) && <MarkAllRead />}
      </div>
      {notifications.length === 0 ? (
        <EmptyState message="Aucune notification pour le moment." />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <Card key={n.id} className={n.read_at ? "opacity-60" : "border-gold/30"}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <p className="font-medium">{n.title}</p>
                <time className="shrink-0 text-xs text-faint">{formatDateTime(n.created_at)}</time>
              </div>
              {n.message && <p className="text-sm text-muted">{n.message}</p>}
              {n.lead_id && (
                <Link href={`/leads/${n.lead_id}`} className="mt-1 inline-block text-xs text-gold hover:underline">
                  Voir le lead →
                </Link>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
