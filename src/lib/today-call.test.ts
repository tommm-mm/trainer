import { describe, expect, it } from "vitest";
import type { Readiness } from "./readiness";
import { band } from "./readiness";
import { readinessReason, todayCall } from "./today-call";

const r = (score: number, parts: Partial<Record<"hrv" | "rhr" | "sleep" | "form", number>>): Readiness => ({
  score,
  band: band(score),
  date: "2026-12-24",
  parts: Object.entries(parts).map(([key, s]) => ({ key: key as "hrv", label: key, score: s, value: "", vs: null })),
});
const plan = { kind: "plan", planId: "a", label: "Tempo", planKind: "run", templateId: null } as const;

describe("readinessReason", () => {
  it("names what helped, or what held you back", () => {
    expect(readinessReason(r(72, { hrv: 67, sleep: 84, rhr: 55, form: 75 }))).toBe("You slept well and HRV is above your usual.");
    expect(readinessReason(r(44, { hrv: 30, sleep: 40, rhr: 50, form: 60 }))).toBe("HRV is under your usual and you slept poorly.");
    expect(readinessReason(r(60, { hrv: 55, sleep: 58 }))).toBe("Your numbers are about normal.");
  });
});

describe("todayCall", () => {
  const call = (x: Partial<Parameters<typeof todayCall>[0]>) => todayCall({ readiness: null, action: plan, hard: false, kind: "run", finished: false, ...x }).title;
  it("follows readiness and the session", () => {
    expect(call({ readiness: r(85, { hrv: 90 }) })).toBe("Great day to train");
    expect(call({ readiness: r(70, { hrv: 70 }) })).toBe("Good to go. Keep the plan.");
    expect(call({ readiness: r(45, { hrv: 30 }), hard: true })).toBe("Keep the plan, start gently");
    expect(call({ readiness: r(44, { hrv: 30 }), hard: true })).toBe("Make today lighter?");
    expect(call({ readiness: r(44, { hrv: 30 }) })).toBe("Take it easy today");
    expect(call({})).toBe("Your plan for today");
  });
  it("without a session", () => {
    expect(call({ action: { kind: "run-or-rest", reason: "x" }, finished: true })).toBe("Done for today");
    expect(call({ action: { kind: "done", reason: "x" } })).toBe("Done for today");
    expect(call({ action: { kind: "run-or-rest", reason: "x" }, readiness: r(30, { hrv: 10 }) })).toBe("A good day to rest");
  });
});
