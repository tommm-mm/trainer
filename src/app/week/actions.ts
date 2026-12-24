"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { niggleField, saveSessionLegs } from "@/app/checkin/legs";
import { getActiveGoal } from "@/lib/queries";
import { isISODate, mondayOf, todayISO } from "@/lib/dates";
import { lighterNote, lighterVersion } from "@/lib/lighter";
import { canSwap, moveError, statusAfterMove } from "@/lib/plan-edit";
import {
  FormError,
  num,
  requiredText,
  text,
  toErrorState,
  type ActionState,
} from "@/lib/form";

// Every status change here is an explicit user action: this is where a
// "proposed" AI plan becomes approved/edited. Nothing else sets these.

async function setPlanStatus(id: string, status: "approved" | "completed") {
  const supabase = await createClient();
  const { error } = await supabase
    .from("weekly_plans")
    .update({ status })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
}

export async function approvePlan(id: string) {
  await setPlanStatus(id, "approved");
}

export async function completePlan(id: string) {
  await setPlanStatus(id, "completed");
}

export async function approveWeek(weekStart: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("weekly_plans")
    .update({ status: "approved" })
    .eq("week_start_date", weekStart)
    .eq("status", "proposed");
  if (error) throw error;
  revalidatePath("/", "layout");
}

export async function deletePlan(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("weekly_plans").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
}

/** The session as it is now: the server decides on this, not on what the screen showed. */
async function getPlan(supabase: Awaited<ReturnType<typeof createClient>>, id: string) {
  const { data, error } = await supabase.from("weekly_plans").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new FormError("That session no longer exists.");
  return data;
}

export async function movePlan(id: string, day: string): Promise<ActionState> {
  try {
    if (!isISODate(day)) throw new FormError("Invalid day.");
    const supabase = await createClient();
    const plan = await getPlan(supabase, id);
    const no = moveError(plan, day, todayISO());
    if (no) throw new FormError(no);
    const { error } = await supabase
      .from("weekly_plans")
      .update({ day, week_start_date: mondayOf(day), status: statusAfterMove(plan.status) })
      .eq("id", id);
    if (error) throw error;
  } catch (err) {
    return toErrorState(err);
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

export type PlanBefore = { session_type: string; target_distance_km: number | null; notes: string | null; status: string };

/** Your tap on "Switch to…": today's hard or long run becomes its easier version. */
export async function lightenPlan(id: string, score: number): Promise<ActionState & { before?: PlanBefore }> {
  let before: PlanBefore;
  try {
    if (!Number.isInteger(score) || score < 0 || score > 100) throw new FormError("Invalid score.");
    const supabase = await createClient();
    const plan = await getPlan(supabase, id);
    const easier = lighterVersion(plan);
    if (!easier || plan.day !== todayISO() || !["approved", "edited"].includes(plan.status)) {
      throw new FormError("This session changed in the meantime. Reload and try again.");
    }
    before = { session_type: plan.session_type, target_distance_km: plan.target_distance_km, notes: plan.notes, status: plan.status };
    const { error } = await supabase
      .from("weekly_plans")
      .update({ ...easier, notes: lighterNote(plan, score), status: "edited" })
      .eq("id", id);
    if (error) throw error;
  } catch (err) {
    return toErrorState(err);
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true, before };
}

/** Undo of `lightenPlan`; refused once the session is done. */
export async function restorePlan(id: string, before: PlanBefore): Promise<ActionState> {
  try {
    if (!["approved", "edited"].includes(before.status)) throw new FormError("Invalid status.");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("weekly_plans")
      .update({ session_type: before.session_type, target_distance_km: before.target_distance_km, notes: before.notes, status: before.status })
      .eq("id", id)
      .eq("status", "edited")
      .select("id");
    if (error) throw error;
    if (!data?.length) throw new FormError("This session changed in the meantime, so it can't be undone.");
  } catch (err) {
    return toErrorState(err);
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

export async function swapPlans(idA: string, idB: string): Promise<ActionState> {
  try {
    const supabase = await createClient();
    const [a, b] = await Promise.all([getPlan(supabase, idA), getPlan(supabase, idB)]);
    if (!canSwap(a, b, todayISO())) throw new FormError("These two sessions can't swap days.");
    // One upsert = one statement: both move or neither does. Only the listed
    // columns change (user_id and session_type are there because they're required).
    const to = (p: typeof a, day: string) => ({
      id: p.id,
      user_id: p.user_id,
      session_type: p.session_type,
      day,
      week_start_date: mondayOf(day),
      status: "edited",
    });
    const { error } = await supabase.from("weekly_plans").upsert([to(a, b.day), to(b, a.day)]);
    if (error) throw error;
  } catch (err) {
    return toErrorState(err);
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

export async function duplicatePlan(id: string, day: string): Promise<ActionState> {
  try {
    if (!isISODate(day)) throw new FormError("Invalid day.");
    if (day < todayISO()) throw new FormError("Pick today or a later day.");
    const supabase = await createClient();
    const p = await getPlan(supabase, id);
    const { error } = await supabase.from("weekly_plans").insert({
      session_type: p.session_type,
      target_distance_km: p.target_distance_km,
      target_sets: p.target_sets,
      template_id: p.template_id,
      notes: p.notes,
      goal_id: p.goal_id,
      day,
      week_start_date: mondayOf(day),
      // You made the copy, so it's already approved.
      status: "approved",
    });
    if (error) throw error;
  } catch (err) {
    return toErrorState(err);
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

function planFields(form: FormData) {
  return {
    session_type: requiredText(form, "session_type", "Session type"),
    target_distance_km: num(form, "target_distance_km", "Distance", {
      min: 0,
      max: 200,
    }),
    target_sets: num(form, "target_sets", "Sets", { min: 0, max: 100, int: true }),
    notes: text(form, "notes"),
    template_id: text(form, "template_id"),
  };
}

export async function updatePlan(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = requiredText(form, "id", "Session");
    const day = requiredText(form, "day", "Day");
    if (!isISODate(day)) throw new FormError("Invalid day.");
    const fields = planFields(form);

    const supabase = await createClient();
    const plan = await getPlan(supabase, id);
    if (day !== plan.day) {
      const no = moveError(plan, day, todayISO());
      if (no) throw new FormError(no);
    }
    // A completed session stays completed; anything else becomes "edited".
    const status = plan.status === "completed" ? "completed" : "edited";
    const { error } = await supabase
      .from("weekly_plans")
      .update({ ...fields, day, week_start_date: mondayOf(day), status })
      .eq("id", id);
    if (error) throw error;
  } catch (err) {
    return toErrorState(err);
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

export async function addPlan(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const day = requiredText(form, "day", "Day");
    if (!isISODate(day)) throw new FormError("Invalid day.");
    const fields = planFields(form);

    const supabase = await createClient();
    const goal = await getActiveGoal(supabase);
    const { error } = await supabase.from("weekly_plans").insert({
      ...fields,
      day,
      week_start_date: mondayOf(day),
      goal_id: goal?.id ?? null,
      // Written by the user, so it's already approved.
      status: "approved",
    });
    if (error) throw error;
  } catch (err) {
    return toErrorState(err);
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

export async function resolveFlag(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("flags")
    .update({ resolved: true })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
}

// ---- post-workout feedback (Garmin-synced activities) ----

export async function saveFeedback(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = requiredText(form, "activity_id", "Activity");
    const feeling = num(form, "feeling_score", "Feeling", { min: 1, max: 10, int: true });
    const rpe = num(form, "rpe", "RPE", { min: 1, max: 10, int: true });
    const notes = text(form, "notes");
    const pain = form.get("pain") === "on";
    const calf = num(form, "calf_score", "Calves", { min: 0, max: 3, int: true });
    const niggle = niggleField(form);
    if (feeling === null && rpe === null && !notes && !pain && calf === null && niggle === null) {
      throw new FormError("Add at least a score or a note, or tap Skip.");
    }

    const supabase = await createClient();
    // Calves go to the check-in of the session's day (feedback often comes a day
    // later). Saved first: once feedback_at is set, the card is gone.
    const { data: session, error: findErr } = await supabase.from("activities").select("date").eq("id", id).single();
    if (findErr) throw findErr;
    await saveSessionLegs(supabase, session.date, calf, niggle);

    const { data: activity, error } = await supabase
      .from("activities")
      .update({
        feeling_score: feeling,
        rpe,
        feedback_notes: notes,
        feedback_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("date, name, type")
      .single();
    if (error) throw error;

    // Pain is escalated to the coach as a flag, never silently acted on.
    if (pain) {
      const { error: flagErr } = await supabase.from("flags").insert({
        date: activity.date,
        type: "pain_reported",
        description: `${activity.name ?? activity.type}: ${notes ?? "pain reported, no details"}`,
      });
      if (flagErr) throw flagErr;
    }
  } catch (err) {
    return toErrorState(err);
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

export async function skipFeedback(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("activities")
    .update({ feedback_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
}
