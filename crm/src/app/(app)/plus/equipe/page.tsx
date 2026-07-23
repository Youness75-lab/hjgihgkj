import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { teamMembers } from "@/lib/services/queries";
import { Card } from "@/components/ui";
import { TeamAdmin } from "./TeamAdmin";

export const dynamic = "force-dynamic";

const ROLE_LABELS = { admin: "Administrateur", sales: "Commercial", viewer: "Observateur" };

export default async function TeamPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const members = teamMembers(getDb(), { includeInactive: user.role === "admin" });

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Équipe</h1>
      <div className="space-y-2">
        {members.map((m) => (
          <Card key={m.id} className={m.active ? "" : "opacity-50"}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium">
                  {m.full_name}
                  {!m.active && <span className="ml-2 text-xs text-red">(désactivé)</span>}
                  {m.active === 1 && m.available_for_assignment === 0 && (
                    <span className="ml-2 text-xs text-orange">(absent)</span>
                  )}
                </p>
                <p className="text-xs text-muted">{m.email} · {ROLE_LABELS[m.role]}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold">{m.active_leads}</p>
                <p className="text-[11px] text-faint">leads actifs</p>
              </div>
            </div>
            {user.role === "admin" && m.id !== user.id && (
              <TeamAdmin member={{ id: m.id, active: m.active === 1, available: m.available_for_assignment === 1, role: m.role }} />
            )}
          </Card>
        ))}
      </div>
      {user.role === "admin" && <TeamAdmin createForm />}
    </div>
  );
}
