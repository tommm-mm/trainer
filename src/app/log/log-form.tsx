"use client";

import { startTransition, useActionState, useState } from "react";
import { paceFromRun } from "@/lib/format";
import { btnPrimary, inputCls, labelCls } from "@/components/ui";
import { logWorkout, updateRun } from "./actions";

type Plan = {
  id: string;
  label: string;
  target_distance_km: number | null;
  target_sets: number | null;
  notes: string | null;
};

export type RunValues = {
  id: string;
  distance_km: number | null;
  duration_min: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  elevation_m: number | null;
  rpe: number | null;
};

export function LogForm({
  date,
  plan,
  run,
}: {
  date: string;
  plan: Plan | null;
  /** Editing this run instead of logging a new one. */
  run?: RunValues | null;
}) {
  const [state, action, pending] = useActionState(run ? updateRun.bind(null, run.id) : logWorkout, { error: null });
  const [distance, setDistance] = useState(
    run ? String(run.distance_km ?? "") : plan?.target_distance_km ? String(plan.target_distance_km) : "",
  );
  const [duration, setDuration] = useState(String(run?.duration_min ?? ""));

  const pace = paceFromRun(
    Number(distance.replace(",", ".")),
    Number(duration.replace(",", ".")),
  );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        // Not `action=`: React would clear what you typed when a value is wrong.
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(() => action(form));
      }}
    >
      {plan && <input type="hidden" name="plan_id" value={plan.id} />}

      {plan && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
          <p className="font-medium text-sky-200">Planned: {plan.label}</p>
          <p className="text-sky-100/80">
            {[
              plan.target_distance_km && `${plan.target_distance_km} km`,
              plan.target_sets && `${plan.target_sets} sets`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {plan.notes && <p className="mt-1 text-xs text-sky-100/70">{plan.notes}</p>}
        </div>
      )}

      <label className={labelCls}>
        Date
        <input type="date" name="date" defaultValue={date} required className={inputCls} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className={labelCls}>
          Distance (km) *
          <input
            name="distance_km"
            inputMode="decimal"
            value={distance}
            onChange={(e) => setDistance(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className={labelCls}>
          Duration (min) *
          <input
            name="duration_min"
            inputMode="decimal"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className={inputCls}
          />
        </label>
        <p className="col-span-2 -mt-1 text-xs text-neutral-400">
          Pace: <span className="tabular-nums text-neutral-200">{pace ? `${pace} /km` : "–"}</span>
        </p>
        <label className={labelCls}>
          Avg HR
          <input name="avg_hr" inputMode="numeric" defaultValue={run?.avg_hr ?? ""} className={inputCls} />
        </label>
        <label className={labelCls}>
          Max HR
          <input name="max_hr" inputMode="numeric" defaultValue={run?.max_hr ?? ""} className={inputCls} />
        </label>
        <label className={labelCls}>
          Elevation (m)
          <input name="elevation_m" inputMode="numeric" defaultValue={run?.elevation_m ?? ""} className={inputCls} />
        </label>
        <label className={labelCls}>
          RPE (1-10)
          <input name="rpe" inputMode="numeric" defaultValue={run?.rpe ?? ""} className={inputCls} />
        </label>
      </div>

      {plan && (
        <label className="flex items-center gap-2 text-sm text-neutral-300">
          <input type="checkbox" name="mark_completed" defaultChecked className="h-4 w-4" />
          Mark planned session as completed
        </label>
      )}

      {state.error && (
        <p role="alert" className="text-sm text-red-400">
          {state.error}
        </p>
      )}

      <button disabled={pending} className={`${btnPrimary} py-2.5`}>
        {pending ? "Saving…" : run ? "Save changes" : "Save run"}
      </button>
    </form>
  );
}
