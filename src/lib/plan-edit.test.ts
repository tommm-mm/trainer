import { describe, expect, it } from "vitest";
import { canSwap, fieldsFor, moveError, pickerWeeks, slotLabel, statusAfterMove, stepValue } from "./plan-edit";

const today = "2026-12-23"; // a Wednesday
const s = (id: string, day: string, status = "approved") => ({ id, day, status });

describe("moving a session", () => {
  it("goes to today or later, never the past, never when done", () => {
    expect(moveError(s("a", "2026-12-24"), today, today)).toBeNull();
    expect(moveError(s("a", "2026-12-24"), "2026-12-22", today)).toMatch(/past/);
    expect(moveError(s("a", "2026-12-24"), "2026-12-24", today)).toMatch(/already on/);
    expect(moveError(s("a", "2026-12-24", "completed"), "2026-12-25", today)).toMatch(/done/);
  });
  it("lets a missed session move forward", () => {
    expect(moveError(s("a", "2026-12-21"), "2026-12-25", today)).toBeNull();
  });
  it("never approves a proposal by moving it", () => {
    expect(statusAfterMove("proposed")).toBe("proposed");
    expect(statusAfterMove("approved")).toBe("edited");
  });
});

describe("swapping", () => {
  it("needs two open sessions of yours, on two days from today on", () => {
    expect(canSwap(s("a", today), s("b", "2026-12-26", "edited"), today)).toBe(true);
    expect(canSwap(s("a", today), s("a", "2026-12-26"), today)).toBe(false);
    expect(canSwap(s("a", today), s("b", today), today)).toBe(false);
  });
  it("leaves proposals and done sessions alone", () => {
    expect(canSwap(s("a", today), s("b", "2026-12-26", "proposed"), today)).toBe(false);
    expect(canSwap(s("a", today, "proposed"), s("b", "2026-12-26"), today)).toBe(false);
    expect(canSwap(s("a", today), s("b", "2026-12-26", "completed"), today)).toBe(false);
  });
  it("doesn't push the other session into the past", () => {
    expect(canSwap(s("a", "2026-12-21"), s("b", "2026-12-26"), today)).toBe(false);
  });
});

describe("day picker weeks", () => {
  it("covers this week and next", () => {
    expect(pickerWeeks("2026-12-21", today)).toEqual(["2026-12-21", "2026-12-28"]);
  });
  it("starts at this week when looking at the past or ahead", () => {
    expect(pickerWeeks("2026-12-07", today)).toEqual(["2026-12-21", "2026-12-28"]);
    expect(pickerWeeks("2027-01-04", today)).toEqual(["2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11"]);
  });
});

describe("fields per type", () => {
  it("shows km for runs, workout and sets for gym", () => {
    expect(fieldsFor("easy_run")).toEqual({ km: true, sets: false, template: false });
    expect(fieldsFor("gym_lower")).toEqual({ km: false, sets: true, template: true });
    expect(fieldsFor("mobility")).toEqual({ km: false, sets: false, template: false });
  });
  it("keeps showing a value the coach set, until the type changes", () => {
    const bike = { session_type: "bike_easy", target_distance_km: 20, target_sets: null, template_id: null };
    expect(fieldsFor("bike_easy", bike).km).toBe(true);
    expect(fieldsFor("swim", bike).km).toBe(false);
  });
});

it("steps numbers, commas included, within limits", () => {
  expect(stepValue("7,5", 1, 200)).toBe("8.5");
  expect(stepValue("", 1, 200)).toBe("1");
  expect(stepValue("0.5", -1, 200)).toBe("0");
  expect(stepValue("200", 1, 200)).toBe("200");
});

it("labels a slot", () => {
  expect(slotLabel({ session_type: "easy_run", target_distance_km: 7 })).toBe("Easy run 7 km");
  expect(slotLabel({ session_type: "gym_lower", target_distance_km: null })).toBe("Gym – lower");
});
