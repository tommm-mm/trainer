// The easier version of today's run on a low-readiness day: one safe default,
// offered and never applied by itself. Bigger changes are for you and the coach.

import { isQuality } from "@/lib/week-checks";
import { slotLabel } from "@/lib/plan-edit";

export const LIGHTER_HARD = 0.8;
export const LIGHTER_LONG = 0.75;

export type Lighter = { session_type: string; target_distance_km: number | null };
const half = (km: number) => Math.max(1, Math.round(km * 2) / 2);

/** Hard run → easy run at 80% of the distance; long run → 75% of it. Nothing for other sessions. */
export function lighterVersion(p: { session_type: string; target_distance_km: number | null }): Lighter | null {
  const km = p.target_distance_km === null ? null : Number(p.target_distance_km);
  if (isQuality(p)) return p.session_type === "race" ? null : { session_type: "easy_run", target_distance_km: km === null ? null : half(km * LIGHTER_HARD) };
  if (p.session_type === "long_run" && km !== null) return { session_type: "long_run", target_distance_km: half(km * LIGHTER_LONG) };
  return null;
}

/** The note the coach reads: what it was, why it changed, and the original text. */
export function lighterNote(p: { session_type: string; target_distance_km: number | null; notes: string | null }, score: number): string {
  return [`Made lighter on the day (readiness ${score}). Was: ${slotLabel(p)}.`, p.notes ? `Original note: ${p.notes}` : null].filter(Boolean).join(" ");
}
