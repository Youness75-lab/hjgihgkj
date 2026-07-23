"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setSettingAction } from "@/app/actions";

export function RoundRobinToggle({ enabled }: { enabled: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium">Attribution automatique (round-robin)</p>
        <p className="mt-1 text-sm text-muted">
          Répartit les nouveaux leads vers le commercial disponible le moins chargé. Les membres
          marqués absents sont exclus.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await setSettingAction("round_robin_enabled", enabled ? "false" : "true");
            router.refresh();
          })
        }
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${enabled ? "bg-green" : "bg-surface-3"}`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${enabled ? "left-6" : "left-1"}`}
        />
      </button>
    </div>
  );
}
