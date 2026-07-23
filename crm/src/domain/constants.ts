import type { LeadStatus, Priority, TaskStatus } from "./types";

export const STATUS_LABELS: Record<LeadStatus, string> = {
  nouveau: "Nouveau",
  a_attribuer: "À attribuer",
  premier_contact: "Premier contact à envoyer",
  contacte: "Contacté",
  qualification: "Qualification en cours",
  qualifie: "Qualifié",
  pret_guide: "Prêt pour le guide",
  a_relancer: "À relancer",
  non_qualifie: "Non qualifié",
  perdu: "Perdu",
  archive: "Archivé",
};

export const PIPELINE_ORDER: LeadStatus[] = [
  "nouveau",
  "a_attribuer",
  "premier_contact",
  "contacte",
  "qualification",
  "qualifie",
  "pret_guide",
  "a_relancer",
  "non_qualifie",
  "perdu",
  "archive",
];

/** Statuts considérés comme actifs (le lead doit avoir un responsable et une prochaine action). */
export const ACTIVE_STATUSES: LeadStatus[] = [
  "premier_contact",
  "contacte",
  "qualification",
  "qualifie",
  "pret_guide",
  "a_relancer",
];

export const PRIORITY_LABELS: Record<Priority, string> = {
  faible: "Faible",
  normal: "Normale",
  haute: "Haute",
  urgente: "Urgente",
};

export const SOURCES = [
  "Meta Ads",
  "Instagram",
  "Facebook",
  "WhatsApp organique",
  "Site web",
  "Recommandation",
  "Partenaire",
  "Appel",
  "Autre",
] as const;

export const CONTACT_TYPES = [
  "Agent immobilier",
  "Agence",
  "Promoteur",
  "Propriétaire",
  "Investisseur",
  "Architecte",
  "Intermédiaire",
  "Autre",
] as const;

export const PROPERTY_TYPES = [
  "Terrain",
  "Villa",
  "Appartement",
  "Résidence",
  "Lotissement",
  "Commerce",
  "Bureau",
  "Hôtel",
  "Projet touristique",
  "Projet industriel",
  "Autre",
] as const;

export const PLATFORMS = [
  "Instagram",
  "Facebook",
  "WhatsApp",
  "TikTok",
  "Site web",
  "Présentation client",
  "Écran commercial",
  "Publicité payante",
  "Autre",
] as const;

export const GOALS = [
  "Promouvoir un bien",
  "Expliquer une localisation",
  "Lancer un projet",
  "Attirer des investisseurs",
  "Présenter un terrain",
  "Différencier une annonce",
  "Soutenir une campagne publicitaire",
  "Autre",
] as const;

export const DISQUALIFICATION_REASONS = [
  "Projet non compatible",
  "Aucun projet réel",
  "Localisation impossible à confirmer",
  "Budget insuffisant",
  "Délai irréaliste",
  "Demande hors service",
  "Prospect non décisionnaire",
  "Informations insuffisantes",
  "Pas de réponse après plusieurs relances",
  "Doublon",
  "Spam",
  "Autre",
] as const;

export const LOST_REASONS = [
  "Plus de réponse",
  "A choisi un autre prestataire",
  "Projet reporté",
  "Projet annulé",
  "Budget insuffisant",
  "Autre",
] as const;

export const TASK_TYPES = [
  "Envoyer le premier message",
  "Attendre une réponse",
  "Relancer sur WhatsApp",
  "Appeler",
  "Demander le pin",
  "Demander des informations",
  "Terminer la qualification",
  "Faire valider la qualification",
  "Préparer pour le guide",
  "Autre",
] as const;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  a_faire: "À faire",
  en_cours: "En cours",
  terminee: "Terminée",
  reportee: "Reportée",
  annulee: "Annulée",
};

export const RECOMMENDATIONS = [
  "Fortement qualifié",
  "Qualifié",
  "À approfondir",
  "À relancer",
  "Non qualifié",
] as const;

export const LANGUAGES = ["Français", "Arabe", "Darija", "Anglais", "Espagnol", "Autre"] as const;

export const PROJECT_STATUSES = ["Construit", "En construction", "Sur plan", "Terrain nu"] as const;

export const QUALIFICATION_LEVELS = {
  priorite_elevee: "Priorité élevée",
  qualifie: "Qualifié",
  a_approfondir: "À approfondir",
  faible_priorite: "Faible priorité",
} as const;

export const DEFAULT_QUICK_REPLIES: { title: string; category: string; content: string }[] = [
  {
    title: "Message initial",
    category: "Premier contact",
    content:
      "Bonjour et merci pour votre intérêt.\n\nNous créons des vidéos géographiques qui permettent de présenter clairement l'emplacement, les accès et l'environnement d'un projet immobilier.\n\nPour mieux comprendre votre besoin, puis-je vous poser quelques questions rapides ?",
  },
  {
    title: "Message de qualification",
    category: "Qualification",
    content:
      "Quel type de bien ou de projet souhaitez-vous promouvoir, et dans quelle ville se trouve-t-il ?",
  },
  {
    title: "Demande de pin",
    category: "Qualification",
    content:
      "Avez-vous déjà le pin exact ou les coordonnées de la localisation à présenter ?",
  },
  {
    title: "Demande de délai",
    category: "Qualification",
    content: "À quelle date souhaitez-vous idéalement recevoir la vidéo ?",
  },
  {
    title: "Relance 24 heures",
    category: "Relance",
    content:
      "Bonjour, je me permets de revenir vers vous concernant votre projet immobilier. Souhaitez-vous toujours recevoir plus d'informations sur la vidéo de géolocalisation ?",
  },
  {
    title: "Relance finale",
    category: "Relance",
    content:
      "Bonjour, je vous envoie un dernier message concernant votre demande. Si le projet est toujours d'actualité, vous pouvez simplement répondre ici et nous reprendrons la conversation.",
  },
];
