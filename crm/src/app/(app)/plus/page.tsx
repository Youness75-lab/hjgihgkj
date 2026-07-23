import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, logout } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { unreadCount } from "@/lib/services/queries";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

const ROLE_LABELS = { admin: "Administrateur", sales: "Commercial", viewer: "Observateur" };

export default async function MorePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const unread = unreadCount(getDb(), user.id);

  const items = [
    { href: "/plus/notifications", label: "Notifications", badge: unread },
    { href: "/plus/equipe", label: "Équipe" },
    { href: "/plus/statistiques", label: "Statistiques" },
    { href: "/plus/reponses-rapides", label: "Réponses rapides" },
    ...(user.role === "admin" ? [{ href: "/plus/parametres", label: "Paramètres" }] : []),
  ];

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Plus</h1>
      <Card className="mb-4">
        <p className="font-medium">{user.full_name}</p>
        <p className="text-sm text-muted">{user.email}</p>
        <p className="mt-1 inline-block rounded-full bg-surface-3 px-2 py-0.5 text-xs text-gold">
          {ROLE_LABELS[user.role]}
        </p>
      </Card>
      <nav className="space-y-2">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center justify-between rounded-card border border-border bg-surface px-4 py-3.5 text-sm font-medium transition-colors hover:bg-surface-2"
          >
            {item.label}
            <span className="flex items-center gap-2">
              {"badge" in item && (item.badge ?? 0) > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red px-1.5 text-[11px] font-bold text-white">
                  {item.badge}
                </span>
              )}
              <span className="text-faint">→</span>
            </span>
          </Link>
        ))}
      </nav>
      <form
        action={async () => {
          "use server";
          await logout();
          redirect("/login");
        }}
        className="mt-6"
      >
        <button type="submit" className="w-full rounded-card border border-red/40 bg-red/10 px-4 py-3 text-sm font-medium text-red">
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
