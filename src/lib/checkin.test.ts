import { describe, expect, it } from "vitest";
import { isNiggle, mergeLegs, niggleFlag } from "./checkin";

describe("niggleFlag", () => {
  it("flags a calf score from 2 and any niggle", () => {
    expect(niggleFlag(0, null)).toBeNull();
    expect(niggleFlag(1, null)).toBeNull();
    expect(niggleFlag(null, null)).toBeNull();
    expect(niggleFlag(2, null)).toBe("Calves 2/3 (tight / sore)");
    expect(niggleFlag(3, "achilles", " left side ")).toBe("Calves 3/3 (it limits me) · niggle: Achilles. left side");
    expect(niggleFlag(0, "knee")).toBe("niggle: Knee");
  });
  it("knows the areas", () => {
    expect(isNiggle("lower_back")).toBe(true);
    expect(isNiggle("neck")).toBe(false);
  });
});

describe("mergeLegs", () => {
  const day = (calf_score: number | null, niggle: string | null = null, notes: string | null = null) => ({ calf_score, niggle, notes });
  it("starts a day without a check-in", () => {
    expect(mergeLegs(null, 1, null)).toEqual(day(1));
  });
  it("keeps the worst calf score of the day", () => {
    expect(mergeLegs(day(2), 0, null)).toEqual(day(2));
    expect(mergeLegs(day(0), 3, null)).toEqual(day(3));
  });
  it("an unanswered question changes nothing", () => {
    expect(mergeLegs(day(2, "knee", "left"), null, null)).toEqual(day(2, "knee", "left"));
  });
  it("keeps both niggles, and saving twice changes nothing more", () => {
    const once = mergeLegs(day(1, "knee", "left"), null, "achilles");
    expect(once).toEqual(day(1, "achilles", "left. Also: Knee"));
    expect(mergeLegs(once, null, "achilles")).toEqual(once);
  });
});
