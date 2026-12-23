// Server-side helpers for calves and niggles, shared by the check-in and the
// post-workout feedback. Not a "use server" file: nothing here is an endpoint.
import type { createClient } from "@/lib/supabase/server";
import { isNiggle, mergeLegs, niggleFlag } from "@/lib/checkin";
import { FormError, text } from "@/lib/form";

export function niggleField(form: FormData): string | null {
  const v = text(form, "niggle");
  if (v && !isNiggle(v)) throw new FormError("Unknown niggle area.");
  return v;
}

type DB = Awaited<ReturnType<typeof createClient>>;

/**
 * Keeps that day's `niggle` flag in line with the check-in: opened (or
 * updated) when calves ≥ 2 or a niggle is set, removed when you correct it
 * to nothing. Resolved flags are never touched.
 */
export async function syncNiggleFlag(
  supabase: DB,
  date: string,
  calf: number | null,
  niggle: string | null,
  notes: string | null,
) {
  const description = niggleFlag(calf, niggle, notes);
  const { data: open, error } = await supabase
    .from("flags")
    .select("id")
    .eq("date", date)
    .eq("type", "niggle")
    .eq("resolved", false)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const res = description
    ? open
      ? await supabase.from("flags").update({ description }).eq("id", open.id)
      : await supabase.from("flags").insert({ date, type: "niggle", description })
    : open
      ? await supabase.from("flags").delete().eq("id", open.id)
      : { error: null };
  if (res.error) throw res.error;
}

/**
 * Saves the calves / niggle of a session into that day's check-in. The flag is
 * only touched when something changed, so one you resolved doesn't come back.
 */
export async function saveSessionLegs(supabase: DB, date: string, calf: number | null, niggle: string | null) {
  if (calf === null && niggle === null) return;
  const { data: day, error } = await supabase
    .from("checkins")
    .select("id, calf_score, niggle, notes")
    .eq("date", date)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const next = mergeLegs(day, calf, niggle);
  if (day && next.calf_score === day.calf_score && next.niggle === day.niggle) return;
  // Flag first: if the second write fails, saving again repeats both.
  await syncNiggleFlag(supabase, date, next.calf_score, next.niggle, next.notes);
  const res = day
    ? await supabase.from("checkins").update(next).eq("id", day.id)
    : await supabase.from("checkins").insert({ date, ...next });
  if (res.error) throw res.error;
}
