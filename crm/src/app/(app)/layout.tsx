import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { unreadCount } from "@/lib/services/queries";
import { BottomNav, Sidebar } from "@/components/nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const unread = unreadCount(getDb(), user.id);
  return (
    <div className="min-h-dvh">
      <Sidebar unread={unread} userName={user.full_name} role={user.role} />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-4 md:ml-52 md:max-w-5xl md:pb-8 md:pt-6">
        {children}
      </main>
      <BottomNav unread={unread} />
    </div>
  );
}
