import type { LeadStatus } from "@/domain/types";

/** Couleur de pastille par statut (classes Tailwind). */
export const STATUS_COLORS: Record<LeadStatus, string> = {
  nouveau: "bg-gold/15 text-gold border-gold/30",
  a_attribuer: "bg-gold/15 text-gold border-gold/30",
  premier_contact: "bg-orange/15 text-orange border-orange/30",
  contacte: "bg-surface-3 text-ink border-border-strong",
  qualification: "bg-surface-3 text-ink border-border-strong",
  qualifie: "bg-green/15 text-green border-green/30",
  pret_guide: "bg-green/15 text-green border-green/30",
  a_relancer: "bg-orange/15 text-orange border-orange/30",
  non_qualifie: "bg-red/10 text-red border-red/30",
  perdu: "bg-red/10 text-red border-red/30",
  archive: "bg-surface-2 text-faint border-border",
};

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `il y a ${days} j`;
  return new Date(iso).toLocaleDateString("fr-FR");
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso.length === 10 ? iso + "T00:00:00" : iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Prochaine meilleure action selon le statut du lead. */
export function nextBestAction(status: LeadStatus): { label: string; kind: "assign" | "whatsapp" | "qualify" | "followup" | "guide" | "view" } {
  switch (status) {
    case "nouveau":
    case "a_attribuer":
      return { label: "Attribuer le lead", kind: "assign" };
    case "premier_contact":
      return { label: "Ouvrir WhatsApp", kind: "whatsapp" };
    case "contacte":
      return { label: "Enregistrer la réponse", kind: "qualify" };
    case "qualification":
      return { label: "Continuer la qualification", kind: "qualify" };
    case "a_relancer":
      return { label: "Relancer maintenant", kind: "followup" };
    case "qualifie":
      return { label: "Préparer pour le guide", kind: "guide" };
    default:
      return { label: "Voir le lead", kind: "view" };
  }
}
