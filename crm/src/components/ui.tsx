import type { LeadStatus } from "@/domain/types";
import { STATUS_LABELS } from "@/domain/constants";
import { STATUS_COLORS } from "@/lib/ui-helpers";

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_COLORS[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function SectionTitle({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <h2 className="mb-2 mt-6 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted first:mt-0">
      {children}
      {count !== undefined && count > 0 && (
        <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-bold text-ink">{count}</span>
      )}
    </h2>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-card border border-border bg-surface px-4 py-6 text-center text-sm text-muted">
      {message}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-card border border-border bg-surface p-4 ${className}`}>{children}</div>
  );
}

export const inputCls =
  "w-full rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-base outline-none focus:border-gold placeholder:text-faint";
export const labelCls = "mb-1 block text-sm text-muted";
export const btnPrimary =
  "inline-flex items-center justify-center rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-50";
export const btnSecondary =
  "inline-flex items-center justify-center rounded-lg border border-border-strong bg-surface-2 px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-3 disabled:opacity-50";
export const btnWhatsApp =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-whatsapp px-4 py-2.5 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-50";
export const btnDanger =
  "inline-flex items-center justify-center rounded-lg border border-red/40 bg-red/10 px-4 py-2.5 text-sm font-medium text-red transition-colors hover:bg-red/20 disabled:opacity-50";
