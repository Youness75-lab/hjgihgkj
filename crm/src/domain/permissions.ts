import type { Lead, Profile, Role } from "./types";

/**
 * Permissions centralisées, appliquées côté serveur dans chaque action.
 * L'interface ne fait que refléter ces règles — jamais les définir.
 */

export type Capability =
  | "leads.view_all"
  | "leads.view_own"
  | "leads.create"
  | "leads.edit"
  | "leads.assign"
  | "leads.change_status"
  | "leads.force_status"
  | "leads.restore_archived"
  | "qualification.edit"
  | "notes.add"
  | "tasks.manage"
  | "users.manage"
  | "settings.manage"
  | "quick_replies.manage"
  | "stats.view";

const ROLE_CAPABILITIES: Record<Role, Capability[]> = {
  admin: [
    "leads.view_all", "leads.view_own", "leads.create", "leads.edit", "leads.assign",
    "leads.change_status", "leads.force_status", "leads.restore_archived",
    "qualification.edit", "notes.add", "tasks.manage",
    "users.manage", "settings.manage", "quick_replies.manage", "stats.view",
  ],
  sales: [
    "leads.view_all", "leads.view_own", "leads.create", "leads.edit",
    "leads.change_status", "qualification.edit", "notes.add", "tasks.manage", "leads.assign",
  ],
  viewer: ["leads.view_all", "leads.view_own", "stats.view"],
};

export function hasCapability(role: Role, cap: Capability): boolean {
  return ROLE_CAPABILITIES[role]?.includes(cap) ?? false;
}

/** Un commercial ne peut modifier que les leads qui lui sont attribués ou sans responsable. */
export function canEditLead(user: Pick<Profile, "id" | "role">, lead: Pick<Lead, "assigned_to">): boolean {
  if (user.role === "admin") return true;
  if (user.role === "viewer") return false;
  return lead.assigned_to === null || lead.assigned_to === user.id;
}

export const PERMISSION_DENIED = "Vous n'avez pas l'autorisation d'effectuer cette action.";
