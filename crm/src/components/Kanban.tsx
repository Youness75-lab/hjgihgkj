"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LeadWithOwner } from "@/lib/services/queries";
import type { LeadStatus } from "@/domain/types";
import { PIPELINE_ORDER, STATUS_LABELS, DISQUALIFICATION_REASONS, LOST_REASONS } from "@/domain/constants";
import { allowedTargets } from "@/domain/status";
import { changeStatusAction } from "@/app/actions";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "./ui";

const COLUMNS: LeadStatus[] = PIPELINE_ORDER.filter((s) => s !== "archive");

interface PendingDrop {
  lead: LeadWithOwner;
  target: LeadStatus;
}

/** Vue pipeline desktop. Glisser un lead vers un statut valide ; les
 * transitions exigeant un motif ou une date ouvrent un petit formulaire. */
export function Kanban({ leads, canEdit }: { leads: LeadWithOwner[]; isAdmin?: boolean; canEdit: boolean }) {
  const [dragged, setDragged] = useState<LeadWithOwner | null>(null);
  const [pendingDrop, setPendingDrop] = useState<PendingDrop | null>(null);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const doChange = (lead: LeadWithOwner, target: LeadStatus, extra?: { reason?: string; reasonComment?: string; followUpDate?: string }) => {
    setError(null);
    startTransition(async () => {
      const r = await changeStatusAction(lead.id, { target, ...extra });
      if (!r.ok) setError(`${lead.display_name} : ${r.error}`);
      else {
        setPendingDrop(null);
        setReason(""); setComment(""); setFollowUpDate("");
        router.refresh();
      }
    });
  };

  const onDrop = (target: LeadStatus) => {
    if (!dragged || !canEdit) return;
    const lead = dragged;
    setDragged(null);
    if (lead.status === target) return;
    if (!allowedTargets(lead.status).includes(target)) {
      setError(`Passage impossible de « ${STATUS_LABELS[lead.status]} » vers « ${STATUS_LABELS[target]} ».`);
      return;
    }
    if (target === "non_qualifie" || target === "perdu" || target === "a_relancer") {
      setPendingDrop({ lead, target });
      return;
    }
    doChange(lead, target);
  };

  return (
    <div>
      {error && (
        <p role="alert" className="mb-2 rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-sm text-red">
          {error}{" "}
          <button type="button" className="underline" onClick={() => setError(null)}>Fermer</button>
        </p>
      )}
      <div className="flex gap-3 overflow-x-auto pb-4">
        {COLUMNS.map((status) => {
          const items = leads.filter((l) => l.status === status);
          return (
            <div
              key={status}
              onDragOver={(e) => { if (dragged && allowedTargets(dragged.status).includes(status)) e.preventDefault(); }}
              onDrop={() => onDrop(status)}
              className={`w-56 shrink-0 rounded-card border bg-surface p-2 ${
                dragged && allowedTargets(dragged.status).includes(status) ? "border-gold/50" : "border-border"
              }`}
            >
              <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted">
                {STATUS_LABELS[status]} <span className="text-faint">({items.length})</span>
              </p>
              <div className="space-y-2">
                {items.map((lead) => (
                  <div
                    key={lead.id}
                    draggable={canEdit}
                    onDragStart={() => setDragged(lead)}
                    onDragEnd={() => setDragged(null)}
                    className="cursor-grab rounded-lg border border-border bg-surface-2 p-2 text-sm active:cursor-grabbing"
                  >
                    <Link href={`/leads/${lead.id}`} className="font-medium hover:text-gold">
                      {lead.display_name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      {[lead.city, lead.owner_name ?? "Sans responsable"].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {pendingDrop && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-card border border-border bg-surface p-4">
            <h3 className="mb-3 font-semibold">
              {pendingDrop.lead.display_name} → {STATUS_LABELS[pendingDrop.target]}
            </h3>
            {pendingDrop.target === "a_relancer" ? (
              <div className="mb-3">
                <label className={labelCls}>Date de relance (obligatoire)</label>
                <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className={inputCls} />
              </div>
            ) : (
              <>
                <div className="mb-3">
                  <label className={labelCls}>Motif (obligatoire)</label>
                  <select value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
                    <option value="">Choisir un motif…</option>
                    {(pendingDrop.target === "non_qualifie" ? DISQUALIFICATION_REASONS : LOST_REASONS).map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div className="mb-3">
                  <label className={labelCls}>Commentaire {reason === "Autre" ? "(obligatoire)" : "(facultatif)"}</label>
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} className={inputCls} />
                </div>
              </>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className={btnSecondary} onClick={() => setPendingDrop(null)}>
                Annuler
              </button>
              <button
                type="button"
                disabled={pending}
                className={btnPrimary}
                onClick={() =>
                  doChange(pendingDrop.lead, pendingDrop.target, {
                    reason: reason || undefined,
                    reasonComment: comment || undefined,
                    followUpDate: followUpDate || undefined,
                  })
                }
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
