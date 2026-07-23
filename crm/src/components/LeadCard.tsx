import Link from "next/link";
import type { LeadWithOwner } from "@/lib/services/queries";
import { StatusBadge } from "./ui";
import { nextBestAction, timeAgo, todayStr } from "@/lib/ui-helpers";
import { waLink } from "@/domain/phone";

/**
 * Carte compacte d'un lead. Le bouton principal mène à la fiche
 * (où la prochaine action est mise en avant) ; WhatsApp est accessible directement.
 */
export function LeadCard({ lead }: { lead: LeadWithOwner }) {
  const action = nextBestAction(lead.status);
  const overdue = lead.next_action_at != null && lead.next_action_at < todayStr();
  const dueToday = lead.next_action_at === todayStr();

  return (
    <article
      className={`fade-up rounded-card border bg-surface p-3 ${
        overdue ? "border-red/40" : dueToday ? "border-orange/40" : "border-border"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <Link href={`/leads/${lead.id}`} className="min-w-0 flex-1">
          <p className="truncate font-medium">{lead.display_name}</p>
          <p className="mt-0.5 truncate text-xs text-muted">
            {[lead.company_name, lead.city, lead.property_type].filter(Boolean).join(" · ") || lead.contact_type}
          </p>
        </Link>
        <StatusBadge status={lead.status} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span>{lead.source}</span>
        <span>{lead.owner_name ?? "Sans responsable"}</span>
        <span>{timeAgo(lead.last_activity_at)}</span>
        {lead.next_action_at && (
          <span className={overdue ? "font-medium text-red" : dueToday ? "font-medium text-orange" : ""}>
            {overdue ? "En retard" : dueToday ? "Aujourd'hui" : `Prévu le ${lead.next_action_at.split("-").reverse().join("/")}`}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Link
          href={`/leads/${lead.id}`}
          className="flex-1 rounded-lg bg-surface-3 py-2 text-center text-sm font-medium text-ink transition-colors hover:bg-border"
        >
          {action.label}
        </Link>
        <a
          href={waLink(lead.normalized_phone)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ouvrir WhatsApp avec ${lead.display_name}`}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-whatsapp/40 bg-whatsapp/10 text-whatsapp"
        >
          ✆
        </a>
      </div>
    </article>
  );
}
