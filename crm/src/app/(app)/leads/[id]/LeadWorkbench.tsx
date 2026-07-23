"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LeadStatus, Priority } from "@/domain/types";
import {
  DISQUALIFICATION_REASONS, LOST_REASONS, STATUS_LABELS, TASK_TYPES,
} from "@/domain/constants";
import { allowedTargets } from "@/domain/status";
import { waLink } from "@/domain/phone";
import {
  assignLeadAction, autoAssignLeadAction, changeStatusAction, createTaskAction,
  markFirstMessageSentAction, recordResponseAction, restoreLeadAction,
} from "@/app/actions";
import { btnPrimary, btnSecondary, btnWhatsApp, inputCls, labelCls } from "@/components/ui";

interface LeadProps {
  id: string;
  display_name: string;
  status: LeadStatus;
  assigned_to: string | null;
  normalized_phone: string;
  priority: Priority;
}

type Panel = "none" | "whatsapp" | "status" | "assign" | "task" | "after_message";

export function LeadWorkbench({
  lead, editable, isAdmin, selfId, team, quickReplies, qualificationComplete, hasFirstMessage,
}: {
  lead: LeadProps;
  editable: boolean;
  isAdmin: boolean;
  selfId: string;
  team: { id: string; name: string; load: number }[];
  quickReplies: { id: string; title: string; category: string; content: string }[];
  qualificationComplete: boolean;
  hasFirstMessage: boolean;
}) {
  const [panel, setPanel] = useState<Panel>("none");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, successMsg?: string, nextPanel: Panel = "none") => {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) { setError(r.error ?? "Une erreur est survenue."); return; }
      if (successMsg) setMessage(successMsg);
      setPanel(nextPanel);
      router.refresh();
    });
  };

  if (!editable && lead.status !== "archive") {
    return (
      <div className="mb-2 rounded-card border border-border bg-surface px-4 py-3 text-sm text-muted">
        Consultation seule — vous n&apos;avez pas l&apos;autorisation de modifier ce lead.
      </div>
    );
  }

  const sticky = stickyAction(lead.status, qualificationComplete);

  return (
    <div className="mb-2">
      {/* Barre d'actions principales */}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnWhatsApp} onClick={() => setPanel(panel === "whatsapp" ? "none" : "whatsapp")}>
          ✆ WhatsApp
        </button>
        <a href={`tel:${lead.normalized_phone}`} className={btnSecondary}>Appeler</a>
        <button
          type="button"
          className={btnSecondary}
          onClick={() => {
            navigator.clipboard?.writeText(lead.normalized_phone);
            setMessage("Numéro copié.");
          }}
        >
          Copier le numéro
        </button>
        <button type="button" className={btnSecondary} onClick={() => setPanel(panel === "status" ? "none" : "status")}>
          Changer le statut
        </button>
        <button type="button" className={btnSecondary} onClick={() => setPanel(panel === "assign" ? "none" : "assign")}>
          Attribuer
        </button>
        <button type="button" className={btnSecondary} onClick={() => setPanel(panel === "task" ? "none" : "task")}>
          Planifier une relance
        </button>
        {lead.status === "contacte" && (
          <button
            type="button"
            className={btnSecondary}
            onClick={() => run(() => recordResponseAction(lead.id), "Réponse enregistrée. La qualification peut commencer.")}
          >
            Il a répondu
          </button>
        )}
        {lead.status === "archive" && isAdmin && (
          <button type="button" className={btnSecondary} onClick={() => run(() => restoreLeadAction(lead.id), "Lead restauré.")}>
            Restaurer
          </button>
        )}
      </div>

      {message && <p className="mt-2 rounded-lg border border-green/30 bg-green/10 px-3 py-2 text-sm text-green">{message}</p>}
      {error && <p role="alert" className="mt-2 rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-sm text-red">{error}</p>}

      {/* Panneau WhatsApp */}
      {panel === "whatsapp" && (
        <WhatsAppPanel
          lead={lead}
          quickReplies={quickReplies}
          hasFirstMessage={hasFirstMessage}
          pending={pending}
          onConfirmSent={() =>
            run(() => markFirstMessageSentAction(lead.id), "Premier message envoyé. Que souhaitez-vous faire ensuite ?", "after_message")
          }
        />
      )}

      {/* Suivi après premier message */}
      {panel === "after_message" && (
        <AfterMessagePanel
          pending={pending}
          onPick={(days) => {
            if (days === null) { setPanel("none"); return; }
            const due = new Date(Date.now() + days * 24 * 3600 * 1000).toISOString().slice(0, 10);
            run(
              () => createTaskAction({
                leadId: lead.id,
                taskType: days === 1 ? "Attendre une réponse" : "Relancer sur WhatsApp",
                dueDate: due,
              }),
              "Relance planifiée.",
            );
          }}
          onCustom={() => setPanel("task")}
        />
      )}

      {/* Changement de statut */}
      {panel === "status" && (
        <StatusPanel
          lead={lead}
          isAdmin={isAdmin}
          pending={pending}
          onSubmit={(input) =>
            run(
              () => changeStatusAction(lead.id, input),
              input.target === "pret_guide"
                ? "Ce lead est maintenant prêt pour recevoir le guide commercial."
                : "Statut mis à jour.",
            )
          }
        />
      )}

      {/* Attribution */}
      {panel === "assign" && (
        <div className="fade-up mt-3 rounded-card border border-border bg-surface p-4">
          <AssignPanel
            isAdmin={isAdmin}
            selfId={selfId}
            team={team}
            pending={pending}
            onAssign={(ownerId, reason) => run(() => assignLeadAction(lead.id, ownerId, reason), "Lead attribué.")}
            onAuto={() => run(() => autoAssignLeadAction(lead.id), "Lead attribué automatiquement.")}
          />
        </div>
      )}

      {/* Nouvelle relance */}
      {panel === "task" && (
        <TaskPanel
          pending={pending}
          team={team}
          defaultAssignee={lead.assigned_to ?? selfId}
          onSubmit={(input) =>
            run(() => createTaskAction({ leadId: lead.id, ...input }), "Relance planifiée.")
          }
        />
      )}

      {/* Bouton sticky mobile : prochaine meilleure action */}
      <div className="fixed inset-x-0 bottom-14 z-30 border-t border-border bg-bg/95 p-3 backdrop-blur md:hidden" style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
        {sticky.kind === "qualify" ? (
          <Link href={`/leads/${lead.id}/qualification`} className={`${btnPrimary} w-full py-3`}>
            {sticky.label}
          </Link>
        ) : sticky.kind === "whatsapp" ? (
          <button type="button" className={`${btnWhatsApp} w-full py-3`} onClick={() => setPanel("whatsapp")}>
            {sticky.label}
          </button>
        ) : sticky.kind === "assign" ? (
          <button type="button" className={`${btnPrimary} w-full py-3`} onClick={() => setPanel("assign")}>
            {sticky.label}
          </button>
        ) : sticky.kind === "guide" ? (
          <button type="button" className={`${btnPrimary} w-full py-3`} onClick={() => setPanel("status")}>
            {sticky.label}
          </button>
        ) : sticky.kind === "responded" ? (
          <button
            type="button"
            className={`${btnPrimary} w-full py-3`}
            onClick={() => run(() => recordResponseAction(lead.id), "Réponse enregistrée. La qualification peut commencer.")}
          >
            {sticky.label}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function stickyAction(status: LeadStatus, qualificationComplete: boolean): { label: string; kind: "assign" | "whatsapp" | "qualify" | "guide" | "responded" | "none" } {
  switch (status) {
    case "nouveau":
    case "a_attribuer":
      return { label: "Attribuer le lead", kind: "assign" };
    case "premier_contact":
      return { label: "Ouvrir WhatsApp", kind: "whatsapp" };
    case "contacte":
      return { label: "Il a répondu — continuer", kind: "responded" };
    case "qualification":
      return { label: qualificationComplete ? "Valider la qualification" : "Continuer la qualification", kind: "qualify" };
    case "a_relancer":
      return { label: "Relancer maintenant", kind: "whatsapp" };
    case "qualifie":
      return { label: "Préparer pour le guide", kind: "guide" };
    default:
      return { label: "", kind: "none" };
  }
}

function WhatsAppPanel({
  lead, quickReplies, hasFirstMessage, pending, onConfirmSent,
}: {
  lead: LeadProps;
  quickReplies: { id: string; title: string; category: string; content: string }[];
  hasFirstMessage: boolean;
  pending: boolean;
  onConfirmSent: () => void;
}) {
  const [selected, setSelected] = useState(quickReplies[0]?.id ?? "");
  const [copied, setCopied] = useState(false);
  const reply = quickReplies.find((q) => q.id === selected);
  return (
    <div className="fade-up mt-3 rounded-card border border-border bg-surface p-4">
      <p className="mb-2 text-sm font-medium">Message WhatsApp</p>
      <label htmlFor="qr" className={labelCls}>Réponse rapide</label>
      <select id="qr" value={selected} onChange={(e) => { setSelected(e.target.value); setCopied(false); }} className={inputCls}>
        {quickReplies.map((q) => (
          <option key={q.id} value={q.id}>{q.category} — {q.title}</option>
        ))}
      </select>
      {reply && (
        <p className="mt-2 whitespace-pre-wrap rounded-lg border border-border bg-surface-2 p-3 text-sm text-muted">
          {reply.content}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={btnSecondary}
          onClick={() => {
            if (reply) navigator.clipboard?.writeText(reply.content);
            setCopied(true);
          }}
        >
          {copied ? "Copié ✓" : "Copier le message"}
        </button>
        <a
          href={waLink(lead.normalized_phone, reply?.content)}
          target="_blank"
          rel="noopener noreferrer"
          className={btnWhatsApp}
        >
          Ouvrir WhatsApp
        </a>
        {!hasFirstMessage && (
          <button type="button" disabled={pending} className={btnPrimary} onClick={onConfirmSent}>
            J&apos;ai envoyé le premier message
          </button>
        )}
      </div>
      {!hasFirstMessage && (
        <p className="mt-2 text-xs text-faint">
          L&apos;envoi se fait dans WhatsApp — confirmez ensuite ici pour l&apos;enregistrer dans l&apos;historique.
        </p>
      )}
    </div>
  );
}

function AfterMessagePanel({
  pending, onPick, onCustom,
}: {
  pending: boolean;
  onPick: (days: number | null) => void;
  onCustom: () => void;
}) {
  return (
    <div className="fade-up mt-3 rounded-card border border-green/30 bg-surface p-4">
      <p className="mb-3 text-sm font-medium text-green">Premier message envoyé. Que souhaitez-vous faire ensuite ?</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} className={btnSecondary} onClick={() => onPick(1)}>Attendre une réponse demain</button>
        <button type="button" disabled={pending} className={btnSecondary} onClick={() => onPick(1)}>Relancer dans 24 h</button>
        <button type="button" disabled={pending} className={btnSecondary} onClick={() => onPick(2)}>Relancer dans 48 h</button>
        <button type="button" disabled={pending} className={btnSecondary} onClick={onCustom}>Date personnalisée</button>
        <button type="button" disabled={pending} className={btnSecondary} onClick={() => onPick(null)}>Aucune relance pour le moment</button>
      </div>
    </div>
  );
}

function StatusPanel({
  lead, isAdmin, pending, onSubmit,
}: {
  lead: LeadProps;
  isAdmin: boolean;
  pending: boolean;
  onSubmit: (input: { target: LeadStatus; reason?: string; reasonComment?: string; followUpDate?: string; force?: boolean; forceJustification?: string }) => void;
}) {
  const targets = allowedTargets(lead.status);
  const all = (Object.keys(STATUS_LABELS) as LeadStatus[]).filter((s) => s !== lead.status);
  const [target, setTarget] = useState<LeadStatus | "">(lead.status === "qualifie" ? "pret_guide" : "");
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [force, setForce] = useState(false);
  const [justification, setJustification] = useState("");
  const choices = force ? all : targets;
  const needsReason = target === "non_qualifie" || target === "perdu";
  const needsDate = target === "a_relancer";

  return (
    <div className="fade-up mt-3 rounded-card border border-border bg-surface p-4">
      <p className="mb-2 text-sm font-medium">Changer le statut</p>
      <p className="mb-2 text-xs text-muted">Statut actuel : {STATUS_LABELS[lead.status]}</p>
      <label htmlFor="target" className={labelCls}>Nouveau statut</label>
      <select id="target" value={target} onChange={(e) => setTarget(e.target.value as LeadStatus)} className={inputCls}>
        <option value="">Choisir…</option>
        {choices.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
      </select>

      {needsReason && (
        <>
          <label htmlFor="reason" className={`${labelCls} mt-3`}>Motif (obligatoire)</label>
          <select id="reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
            <option value="">Choisir un motif…</option>
            {(target === "non_qualifie" ? DISQUALIFICATION_REASONS : LOST_REASONS).map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <label htmlFor="comment" className={`${labelCls} mt-3`}>
            Commentaire {reason === "Autre" ? "(obligatoire)" : "(facultatif)"}
          </label>
          <textarea id="comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className={inputCls} />
        </>
      )}
      {needsDate && (
        <>
          <label htmlFor="fud" className={`${labelCls} mt-3`}>Date de relance (obligatoire)</label>
          <input id="fud" type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className={inputCls} />
        </>
      )}

      {isAdmin && (
        <div className="mt-3">
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} className="h-4 w-4" />
            Forcer la transition (administrateur)
          </label>
          {force && (
            <>
              <label htmlFor="just" className={`${labelCls} mt-2`}>Justification écrite (obligatoire)</label>
              <textarea id="just" rows={2} value={justification} onChange={(e) => setJustification(e.target.value)} className={inputCls} />
            </>
          )}
        </div>
      )}

      <div className="mt-3">
        <button
          type="button"
          disabled={pending || !target}
          className={btnPrimary}
          onClick={() =>
            target &&
            onSubmit({
              target,
              reason: reason || undefined,
              reasonComment: comment || undefined,
              followUpDate: followUpDate || undefined,
              force: force || undefined,
              forceJustification: justification || undefined,
            })
          }
        >
          Confirmer le changement
        </button>
      </div>
    </div>
  );
}

export function AssignPanel({
  isAdmin, selfId, team, pending, onAssign, onAuto,
}: {
  isAdmin: boolean;
  selfId: string;
  team: { id: string; name: string; load: number }[];
  pending: boolean;
  onAssign: (ownerId: string, reason?: string) => void;
  onAuto?: () => void;
}) {
  const [ownerId, setOwnerId] = useState(isAdmin ? "" : selfId);
  const [reason, setReason] = useState("");
  return (
    <div>
      <p className="mb-2 text-sm font-medium">Attribuer le lead</p>
      {isAdmin ? (
        <>
          <label htmlFor="owner" className={labelCls}>Responsable</label>
          <select id="owner" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className={inputCls}>
            <option value="">Choisir un membre…</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>{m.name} — {m.load} leads actifs</option>
            ))}
          </select>
          <label htmlFor="areason" className={`${labelCls} mt-3`}>Motif (facultatif)</label>
          <input id="areason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
        </>
      ) : (
        <p className="mb-2 text-sm text-muted">Vous pouvez prendre ce lead en charge.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || !ownerId}
          className={btnPrimary}
          onClick={() => onAssign(ownerId, reason || undefined)}
        >
          {isAdmin ? "Attribuer" : "Me l'attribuer"}
        </button>
        {isAdmin && onAuto && (
          <button type="button" disabled={pending} className={btnSecondary} onClick={onAuto}>
            Attribution automatique
          </button>
        )}
      </div>
    </div>
  );
}

function TaskPanel({
  pending, team, defaultAssignee, onSubmit,
}: {
  pending: boolean;
  team: { id: string; name: string }[];
  defaultAssignee: string;
  onSubmit: (input: { taskType: string; dueDate: string; dueTime?: string; priority?: Priority; assignedTo?: string; note?: string }) => void;
}) {
  const [taskType, setTaskType] = useState<string>("Relancer sur WhatsApp");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [assignedTo, setAssignedTo] = useState(defaultAssignee);
  const [note, setNote] = useState("");
  return (
    <div className="fade-up mt-3 rounded-card border border-border bg-surface p-4">
      <p className="mb-2 text-sm font-medium">Planifier une relance</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label htmlFor="ttype" className={labelCls}>Type d&apos;action</label>
          <select id="ttype" value={taskType} onChange={(e) => setTaskType(e.target.value)} className={inputCls}>
            {TASK_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="tassignee" className={labelCls}>Responsable</label>
          <select id="tassignee" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className={inputCls}>
            {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="tdate" className={labelCls}>Date (obligatoire)</label>
          <input id="tdate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="ttime" className={labelCls}>Heure (facultative)</label>
          <input id="ttime" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="tprio" className={labelCls}>Priorité</label>
          <select id="tprio" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={inputCls}>
            <option value="faible">Faible</option>
            <option value="normal">Normale</option>
            <option value="haute">Haute</option>
            <option value="urgente">Urgente</option>
          </select>
        </div>
        <div>
          <label htmlFor="tnote" className={labelCls}>Note</label>
          <input id="tnote" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
        </div>
      </div>
      <div className="mt-3">
        <button
          type="button"
          disabled={pending}
          className={btnPrimary}
          onClick={() => onSubmit({ taskType, dueDate, dueTime: dueTime || undefined, priority, assignedTo, note: note || undefined })}
        >
          Planifier
        </button>
      </div>
    </div>
  );
}
