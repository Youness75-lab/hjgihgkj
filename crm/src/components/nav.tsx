"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Aujourd'hui", icon: "☀️" },
  { href: "/leads", label: "Leads", icon: "👥" },
  { href: "/ajouter", label: "Ajouter", icon: "+" },
  { href: "/activite", label: "Activité", icon: "🕘" },
  { href: "/plus", label: "Plus", icon: "☰" },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function BottomNav({ unread }: { unread: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="flex">
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const isAdd = item.href === "/ajouter";
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
                  active ? "text-gold" : "text-muted"
                }`}
              >
                {isAdd ? (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold text-lg font-bold text-black">
                    +
                  </span>
                ) : (
                  <span aria-hidden className="text-base leading-none">{item.icon}</span>
                )}
                <span>{item.label}</span>
                {item.href === "/plus" && unread > 0 && (
                  <span className="absolute right-1/4 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red px-1 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Sidebar({ unread, userName, role }: { unread: number; userName: string; role: string }) {
  const pathname = usePathname();
  const links = [
    ...ITEMS,
    { href: "/plus/statistiques", label: "Statistiques", icon: "📊" },
    { href: "/plus/notifications", label: "Notifications", icon: "🔔" },
  ];
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-52 flex-col border-r border-border bg-surface md:flex">
      <div className="flex items-center gap-2 px-4 py-5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold/40 bg-gold-soft text-sm font-bold text-gold">
          X
        </span>
        <span className="text-sm font-semibold">Xperience CRM</span>
      </div>
      <nav aria-label="Navigation principale" className="flex-1 space-y-1 px-2">
        {links.map((item) => {
          const active = isActive(pathname, item.href) && !(item.href === "/plus" && pathname.startsWith("/plus/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                active ? "bg-surface-3 text-gold" : "text-muted hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <span aria-hidden>{item.icon}</span>
              {item.label}
              {item.href === "/plus/notifications" && unread > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red px-1 text-[10px] font-bold text-white">
                  {unread}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border px-4 py-3 text-xs text-muted">
        <p className="truncate font-medium text-ink">{userName}</p>
        <p>{role === "admin" ? "Administrateur" : role === "sales" ? "Commercial" : "Observateur"}</p>
      </div>
    </aside>
  );
}
