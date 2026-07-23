import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { teamMembers } from "@/lib/services/queries";
import { hasCapability } from "@/domain/permissions";
import { AddLeadForm } from "./AddLeadForm";
import { EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AddLeadPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!hasCapability(user.role, "leads.create")) {
    return (
      <div>
        <h1 className="mb-4 text-2xl font-semibold">Ajouter un lead</h1>
        <EmptyState message="Vous n'avez pas l'autorisation d'effectuer cette action." />
      </div>
    );
  }
  const team = teamMembers(getDb()).filter((m) => m.role !== "viewer");
  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Ajouter un lead</h1>
      <AddLeadForm
        team={team.map((m) => ({ id: m.id, name: m.full_name, load: m.active_leads }))}
        isAdmin={user.role === "admin"}
        selfId={user.id}
      />
    </div>
  );
}
