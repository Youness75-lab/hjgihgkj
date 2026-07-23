"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { markNotificationsReadAction } from "@/app/actions";

export function MarkAllRead() {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(async () => { await markNotificationsReadAction(); router.refresh(); })}
      className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs text-muted hover:text-ink"
    >
      Tout marquer comme lu
    </button>
  );
}
