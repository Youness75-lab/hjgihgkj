"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateTaskStatusAction } from "@/app/actions";

export function TaskDoneButton({ taskId }: { taskId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <div className="shrink-0 text-right">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await updateTaskStatusAction(taskId, "terminee");
            if (!r.ok) setError(r.error);
            else router.refresh();
          })
        }
        className="rounded-lg border border-green/40 bg-green/10 px-3 py-2 text-xs font-medium text-green hover:bg-green/20 disabled:opacity-50"
      >
        Terminée ✓
      </button>
      {error && <p className="mt-1 text-xs text-red">{error}</p>}
    </div>
  );
}
