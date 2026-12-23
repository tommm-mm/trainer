import { describe, expect, it } from "vitest";
import { dayLoad, dayPct, dayTotal, sessionEstimate } from "./day-load";
import { DEFAULT_CALIBRATION } from "./load";
import type { SessionLoad } from "./metrics";

const c = { ...DEFAULT_CALIBRATION, easy_min_per_km: 6.5, easy_rpe: 3, gym_min: 76, gym_rpe: 7, cross_min: 40, cross_rpe: 3 };
const p = (session_type: string, target_distance_km: number | null = null, status = "approved", day = "2026-12-24") => ({ session_type, target_distance_km, status, day });

describe("sessionEstimate", () => {
  it("prices each kind", () => {
    expect(sessionEstimate(p("easy_run", 8), c)).toBe(156);
    expect(sessionEstimate(p("long_run", 20), c)).toBe(390);
    expect(sessionEstimate(p("tempo", 10), c)).toBe(359); // 65′ × 0.92 × 6
    expect(sessionEstimate(p("gym_full"), c)).toBe(532);
    expect(sessionEstimate(p("bike_easy"), c)).toBe(120);
    expect(sessionEstimate(p("mobility"), c)).toBe(0);
    expect(sessionEstimate(p("easy_run"), c)).toBeNull();
  });
});

describe("dayLoad", () => {
  const s = (date: string, load: number): SessionLoad => ({ date, type: "run", minutes: 50, rpe: 3, rpeSource: "entered", load });
  it("adds up the day, without proposals or other days", () => {
    const plans = [p("easy_run", 8, "completed"), p("gym_full"), p("tempo", 10, "proposed"), p("long_run", 20, "approved", "2026-12-26")];
    expect(dayLoad("2026-12-24", plans, [s("2026-12-24", 168.4), s("2026-12-23", 500)], c)).toEqual({ done: 168, planned: 688, left: 532 });
  });
  it("measures progress against done + left, whatever the estimate was", () => {
    expect([dayTotal({ done: 90, planned: 500, left: 196 }), dayPct({ done: 90, planned: 500, left: 196 })]).toEqual([286, 31]);
    expect(dayPct({ done: 450, planned: 532, left: 0 })).toBe(100);
    expect(dayPct({ done: 0, planned: 532, left: 0 })).toBe(100); // ticked by hand
    expect(dayPct({ done: 0, planned: 0, left: 0 })).toBe(0);
  });
  it("a rest day is all zeros", () => {
    expect(dayLoad("2026-12-25", [], [], c)).toEqual({ done: 0, planned: 0, left: 0 });
  });
});
