import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listQuickReplies } from "@/lib/services/quickReplies";
import { QuickRepliesManager } from "./QuickRepliesManager";

export const dynamic = "force-dynamic";

export default async function QuickRepliesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const replies = listQuickReplies(getDb(), { includeInactive: user.role === "admin" });
  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold">Réponses rapides</h1>
      <p className="mb-4 text-sm text-muted">
        Messages WhatsApp copiables. L&apos;envoi se fait toujours manuellement dans WhatsApp.
      </p>
      <QuickRepliesManager
        replies={replies.map((r) => ({ id: r.id, title: r.title, category: r.category, content: r.content, active: r.active === 1 }))}
        isAdmin={user.role === "admin"}
      />
    </div>
  );
}
