// Load of a single day: what's planned (estimated) and what's done. Pure.
//
// Easy and long runs, gym and bike use your own calibration (src/lib/load.ts).
// Hard runs are priced as a whole session: effort 6 at 92% of your easy pace
// time. On the 11 tempo and interval runs up to Dec 2026 that was ~17% off on
// average; the weekly rule (easy load + a flat 100) was ~24% off, always low.
// Weekly targets keep the weekly rule.

import type { LoadCalibration } from "@/lib/load";
import type { SessionLoad } from "@/lib/metrics";
import { sessionKind } from "@/lib/sessions";
import { isQuality } from "@/lib/week-checks";

export type LoadPlan = { day: string; session_type: string; target_distance_km: number | null; status: string };

export const HARD_RUN_RPE = 6;
export const HARD_RUN_PACE = 0.92;

/** Estimated load of a planned session; null for a run without a distance. */
export function sessionEstimate(p: Pick<LoadPlan, "session_type" | "target_distance_km">, c: LoadCalibration): number | null {
  const kind = sessionKind(p.session_type);
  if (kind === "gym") return Math.round(c.gym_min * c.gym_rpe);
  if (kind === "cross") return Math.round(c.cross_min * c.cross_rpe);
  if (kind === "other") return 0;
  if (p.target_distance_km == null) return null;
  const easyMin = Number(p.target_distance_km) * c.easy_min_per_km;
  return Math.round(isQuality(p) ? easyMin * HARD_RUN_PACE * HARD_RUN_RPE : easyMin * c.easy_rpe);
}

export type DayLoad = { done: number; planned: number; left: number };

/** Where the day ends if you do what's left; extra sessions count, so it's never below what's done. */
export const dayTotal = (d: DayLoad) => d.done + d.left;
/** 0–100: how much of the day's work is behind you. */
export const dayPct = (d: DayLoad) => (dayTotal(d) > 0 ? Math.round((d.done / dayTotal(d)) * 100) : d.planned > 0 ? 100 : 0);

/** One day: load done, load planned (your approved sessions) and what's still open. */
export function dayLoad(day: string, plans: LoadPlan[], sessions: SessionLoad[], c: LoadCalibration): DayLoad {
  const mine = plans.filter((p) => p.day === day && p.status !== "proposed");
  const sum = (ps: LoadPlan[]) => ps.reduce((s, p) => s + (sessionEstimate(p, c) ?? 0), 0);
  return {
    done: Math.round(sessions.filter((s) => s.date === day).reduce((s, x) => s + x.load, 0)),
    planned: sum(mine),
    left: sum(mine.filter((p) => p.status !== "completed")),
  };
}
