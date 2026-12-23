import { describe, expect, it } from "vitest";
import { dropIndex, reorder, targetLine } from "./reorder";

const none = new Set<string>();

describe("reorder", () => {
  it("moves down and up", () => {
    expect(reorder(["a", "b", "c"], none, 0, 2)).toEqual(["b", "c", "a"]);
    expect(reorder(["a", "b", "c"], none, 2, 0)).toEqual(["c", "a", "b"]);
  });
  it("keeps an item waiting for undo in its place", () => {
    expect(reorder(["a", "x", "b", "c"], new Set(["x"]), 0, 2)).toEqual(["b", "x", "c", "a"]);
  });
  it("ignores an unknown row and clamps the target", () => {
    expect(reorder(["a", "b"], none, 5, 0)).toEqual(["a", "b"]);
    expect(reorder(["a", "b"], none, 0, 9)).toEqual(["b", "a"]);
  });
});

it("drops where the dragged row's middle passes the others", () => {
  const rows = [0, 60, 120].map((top) => ({ top, height: 60 }));
  expect(dropIndex(rows, 0, 0)).toBe(0);
  expect(dropIndex(rows, 0, 61)).toBe(1);
  expect(dropIndex(rows, 0, 500)).toBe(2);
  expect(dropIndex(rows, 2, -121)).toBe(0);
});

it("sums up a target", () => {
  const v = { sets: 4, rep_min: 6, rep_max: 8, target_rir: 2, rest_seconds: 120, measure: "reps" };
  expect(targetLine(v)).toBe("4 × 6–8 · RIR 2 · rest 120 s");
  expect(targetLine({ ...v, rep_min: null, rep_max: null, target_rir: null, rest_seconds: null, sets: 1 })).toBe("1 set");
  expect(targetLine({ ...v, measure: "time", target_rir: null, rest_seconds: null })).toBe("4 × timed");
});
