import { expect, it } from "vitest";
import { lighterNote, lighterVersion } from "./lighter";

const p = (session_type: string, target_distance_km: number | null = null) => ({ session_type, target_distance_km });

it("offers one easier version of hard and long runs only", () => {
  expect(lighterVersion(p("tempo", 11))).toEqual(p("easy_run", 9));
  expect(lighterVersion(p("fartlek", 8))).toEqual(p("easy_run", 6.5));
  expect(lighterVersion(p("intervals"))).toEqual(p("easy_run"));
  expect(lighterVersion(p("long_run", 20))).toEqual(p("long_run", 15));
  expect(lighterVersion(p("easy_run", 8))).toBeNull();
  expect(lighterVersion(p("gym_full"))).toBeNull();
});
it("never touches a race", () => {
  expect(lighterVersion(p("race", 42.2))).toBeNull();
});
it("keeps the original in the note", () => {
  expect(lighterNote({ ...p("tempo", 11), notes: "3×8′" }, 44)).toBe("Made lighter on the day (readiness 44). Was: Tempo 11 km. Original note: 3×8′");
  expect(lighterNote({ ...p("tempo", 11), notes: null }, 44)).toBe("Made lighter on the day (readiness 44). Was: Tempo 11 km.");
});
