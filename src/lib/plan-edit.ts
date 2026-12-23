// Rules for changing planned sessions by hand (move, swap, which fields a
// session type needs). Pure: the sheets show them, the server actions enforce them.

import { addDays, mondayOf } from "@/lib/dates";
import { sessionKind, sessionLabel } from "@/lib/sessions";

/** A planned session as the day picker sees it. */
export type Slot = {
  id: string;
  day: string;
  session_type: string;
  target_distance_km: number | null;
  status: string;
  notes?: string | null;
};

/** Why a session can't go to that day, or null when it can. */
export function moveError(plan: Pick<Slot, "day" | "status">, to: string, today: string): string | null {
  if (plan.status === "completed") return "This session is already done.";
  if (to === plan.day) return "It's already on that day.";
  if (to < today) return "A session can't move into the past.";
  return null;
}

/**
 * Two sessions can trade days when both are yours (approved or edited) and
 * neither lands in the past. A coach's proposal never swaps: it's not in the
 * plan until you approve it.
 */
export function canSwap(a: Pick<Slot, "id" | "day" | "status">, b: Pick<Slot, "id" | "day" | "status">, today: string): boolean {
  const yours = (s: string) => s === "approved" || s === "edited";
  return a.id !== b.id && a.day !== b.day && yours(a.status) && yours(b.status) && a.day >= today && b.day >= today;
}

/** Moving a proposal doesn't approve it; moving your own session marks it edited. */
export function statusAfterMove(status: string): string {
  return status === "proposed" ? "proposed" : "edited";
}

/** The Mondays the day picker can show: this week up to the week after the one on screen. */
export function pickerWeeks(viewedMonday: string, today: string): string[] {
  const first = mondayOf(today);
  const last = addDays(viewedMonday > first ? viewedMonday : first, 7);
  const weeks: string[] = [];
  for (let m = first; m <= last; m = addDays(m, 7)) weeks.push(m);
  return weeks;
}

export type FieldSet = { km: boolean; sets: boolean; template: boolean };

/**
 * The inputs a session type needs: km for runs, workout + sets for gym.
 * Values the coach already set on this same type stay visible, so saving
 * never drops something you couldn't see.
 */
export function fieldsFor(
  type: string,
  saved?: { session_type: string; target_distance_km: number | null; target_sets: number | null; template_id: string | null },
): FieldSet {
  const kind = sessionKind(type);
  const same = saved?.session_type === type ? saved : null;
  return {
    km: kind === "run" || same?.target_distance_km != null,
    sets: kind === "gym" || same?.target_sets != null,
    template: kind === "gym" || same?.template_id != null,
  };
}

/** −/+ on a number typed as text ("7,5" works); empty counts as 0, never below 0. */
export function stepValue(raw: string, by: number, max: number): string {
  const n = Number(raw.replace(",", "."));
  const next = Math.min(max, Math.max(0, (Number.isFinite(n) ? n : 0) + by));
  return String(Math.round(next * 100) / 100);
}

/** "Easy run 7 km" */
export function slotLabel(s: Pick<Slot, "session_type" | "target_distance_km">): string {
  return `${sessionLabel(s.session_type)}${s.target_distance_km ? ` ${Number(s.target_distance_km)} km` : ""}`;
}
