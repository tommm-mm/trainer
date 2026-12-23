"use client";

import { useActionState } from "react";
import Link from "next/link";
import { btnPrimary } from "@/components/ui";
import { CalfNiggleFields } from "@/components/calf-niggle";
import { quickCheckin } from "@/app/checkin/actions";

/** The 10-second check-in on the Week View: calves 0–3 and a niggle, for today. */
export function QuickCheckin() {
  const [state, action, pending] = useActionState(quickCheckin, { error: null });
  if (state.ok) return null;
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
          <p className="text-xs text-neutral-400">
            Calves 2+ or a niggle goes to your coach as a flag.
          </p>
        <Link href="/checkin" className="shrink-0 text-xs text-emerald-400">
          Full check-in →
        </Link>
      </div>
      <CalfNiggleFields calf={null} niggle={null} />
      {state.error && <p className="text-xs text-red-400">{state.error}</p>}
      <button disabled={pending} className={`${btnPrimary} py-2`}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
