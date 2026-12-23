"use client";

import { startTransition, useActionState, useState } from "react";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";
import { CalfNiggleFields } from "@/components/calf-niggle";
import { InlineButton } from "../today/needs-you";
import { saveFeedback, skipFeedback } from "./actions";

/** Post-workout check: how a synced Garmin session went, and how your calves are, in a few taps. */
export function FeedbackCard({ activityId }: { activityId: string }) {
  const [state, action, pending] = useActionState(saveFeedback, { error: null });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        // Not `action=`: React would clear the notes when something is missing.
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(() => action(form));
      }}
    >
      <input type="hidden" name="activity_id" value={activityId} />
      <Scale name="feeling_score" label="Feeling" low="awful" high="great" />
      <Scale name="rpe" label="Effort (RPE)" low="very easy" high="max" />
      <CalfNiggleFields calf={null} niggle={null} compact />
      <label className={labelCls}>
        Notes (optional)
        <textarea name="notes" rows={2} placeholder="Legs heavy after km 8, HR high for the pace…" className={inputCls} />
      </label>
      <label className="flex min-h-10 items-center gap-2 text-sm text-neutral-200">
        <input type="checkbox" name="pain" className="h-5 w-5" />
        Pain or something off (flags it for the coach)
      </label>

      {state.error && <p role="alert" className="text-xs text-red-400">{state.error}</p>}

      <div className="flex gap-2">
        <button disabled={pending} className={btnPrimary}>
          {pending ? "Saving…" : "Save"}
        </button>
        <InlineButton action={skipFeedback.bind(null, activityId)} className={btnSecondary}>
          Skip
        </InlineButton>
      </div>
    </form>
  );
}

/** 1–10 as big buttons; tap again to clear. */
function Scale({ name, label, low, high }: { name: string; label: string; low: string; high: string }) {
  const [value, setValue] = useState<number | null>(null);
  return (
    <div role="group" aria-label={label}>
      <input type="hidden" name={name} value={value ?? ""} />
      <p className="mb-1.5 flex justify-between text-xs text-neutral-400">
        <span>{label}</span>
        <span>1 = {low} · 10 = {high}</span>
      </p>
      <div className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => setValue(value === n ? null : n)}
            className={`h-11 rounded-lg text-base font-semibold tabular-nums ${value === n ? "bg-emerald-500 text-neutral-950" : "bg-neutral-800 text-neutral-200"}`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
