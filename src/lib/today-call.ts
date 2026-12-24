// The one message on top of Today: what readiness means for today's plan.
// Pure. It informs; only a tap of yours changes the plan.

import type { Readiness, ReadinessPart } from "@/lib/readiness";
import type { SessionKind } from "@/lib/sessions";
import type { TodayAction } from "@/lib/gym/today";

const HIGH: Record<ReadinessPart["key"], string> = {
  hrv: "HRV is above your usual",
  rhr: "resting heart rate is low",
  sleep: "you slept well",
  form: "you're fresh",
};
const LOW: Record<ReadinessPart["key"], string> = {
  hrv: "HRV is under your usual",
  rhr: "resting heart rate is up",
  sleep: "you slept poorly",
  form: "you carry a lot of fatigue",
};

/** "HRV is under your usual and you slept poorly." The two parts that weigh most on the score. */
export function readinessReason(r: Readiness): string {
  const low = r.band === "easy" || r.band === "rest";
  const picked = r.parts
    .filter((p) => (low ? p.score < 45 : p.score >= (p.key === "form" ? 85 : 60)))
    .sort((a, b) => (low ? a.score - b.score : b.score - a.score))
    .slice(0, 2)
    .map((p) => (low ? LOW : HIGH)[p.key]);
  if (picked.length === 0) return low ? "Several numbers are a bit under your usual." : "Your numbers are about normal.";
  const s = picked.join(" and ");
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
}

/**
 * Under this, Today suggests going easier. Stricter than the "easy" band (under
 * 60) on purpose: over 71 days to Dec 2026 the average score was 54, so 60 would
 * have questioned 11 of 22 hard or long days; 45 questions 5.
 */
export const LOW_SCORE = 45;

export type Call = { title: string; text: string };

export function todayCall(x: {
  readiness: Readiness | null;
  action: TodayAction | null;
  /** Today's open session is a hard or long run. */
  hard: boolean;
  kind: SessionKind | null;
  /** Something is done today and nothing planned is left. */
  finished: boolean;
}): Call {
  const { readiness: r, action } = x;
  const why = r ? readinessReason(r) : "No Garmin data from last night yet.";
  const low = !!r && r.score < LOW_SCORE;
  switch (action?.kind) {
    case "resume":
      return { title: "Workout in progress", text: "Pick up where you left off." };
    case "done":
      return { title: "Done for today", text: action.reason };
    case "gym":
      return { title: low ? "Gym, but keep it light" : `${action.templateName} fits today`, text: `${action.reason} ${why}` };
    case "run-or-rest":
      if (x.finished) return { title: "Done for today", text: "Eat, sleep, recover." };
      return { title: r?.band === "rest" ? "A good day to rest" : "No session planned", text: `${action.reason} ${why}` };
    case "plan":
      if (!r) return { title: "Your plan for today", text: why };
      if (low && x.hard) return { title: "Make today lighter?", text: `${why} Today's run is a big one.` };
      if (low)
        return {
          title: "Take it easy today",
          text: `${why} ${x.kind === "gym" ? "Keep a rep or two more in reserve." : x.kind === "run" ? "Keep the run truly easy." : ""}`.trim(),
        };
      if (r.band === "easy") return { title: "Keep the plan, start gently", text: why };
      return { title: r.band === "ready" ? "Great day to train" : "Good to go. Keep the plan.", text: why };
    default:
      return { title: "Today", text: why };
  }
}
