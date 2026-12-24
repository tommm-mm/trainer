"use client";

import { useSyncExternalStore, useTransition } from "react";
import { LOAD_COLOR } from "@/components/dial";
import { useUndo } from "@/components/undo";
import type { Lighter } from "@/lib/lighter";
import { slotLabel, type Slot } from "@/lib/plan-edit";
import type { Call } from "@/lib/today-call";
import { lightenPlan, restorePlan } from "../week/actions";
import type { PickerData } from "../week/day-picker";
import { MoveButton } from "../week/move-sheet";

const KEPT = "trainer:kept";
const subscribe = (cb: () => void) => {
  window.addEventListener(KEPT, cb);
  return () => window.removeEventListener(KEPT, cb);
};
const read = () => {
  try {
    return localStorage.getItem(KEPT);
  } catch {
    return null;
  }
};

/**
 * Low readiness and a big run: compare it with an easier version, then switch,
 * move or keep it. "Keep" is remembered on this phone for today and shows the
 * normal card (children).
 */
export function LighterCard({ call, plan, lighter, loads, score, picker, signals, children }: {
  call: Call;
  plan: Slot;
  lighter: Lighter;
  /** Estimated load now and after the switch. */
  loads: [number, number] | null;
  score: number;
  picker: PickerData;
  signals: { code: string; message: string }[];
  children: React.ReactNode;
}) {
  const key = `${plan.id}:${picker.today}`;
  const kept = useSyncExternalStore(subscribe, read, () => null) === key;
  const { showError, offerUndo } = useUndo();
  const [pending, start] = useTransition();
  if (kept) return children;

  const easier = slotLabel(lighter);
  const change = () =>
    start(async () => {
      const res = await lightenPlan(plan.id, score).catch(() => null);
      if (!res || res.error || !res.before) return showError(res?.error ?? "Couldn't save. Check your connection and try again.");
      const before = res.before;
      offerUndo(`Now ${easier.toLowerCase()}`, () => restorePlan(plan.id, before));
    });
  const keep = () => {
    try {
      localStorage.setItem(KEPT, key);
    } catch {
      // Storage blocked: the question simply stays.
    }
    window.dispatchEvent(new Event(KEPT));
  };
  const other = "flex h-12 flex-1 items-center justify-center rounded-full bg-neutral-800 px-4 text-[15px] font-semibold text-neutral-100";

  return (
    <section className="mb-5 flex flex-col gap-4 rounded-2xl bg-neutral-900 p-5">
      <div>
        <h2 className="text-xl font-bold leading-tight">{call.title}</h2>
        <p className="mt-1.5 text-[15px] leading-snug text-neutral-300">{call.text}</p>
      </div>
      {signals.length > 0 && (
        <ul className="flex flex-col gap-1 text-[13px] text-amber-200">
          {signals.map((s) => (
            <li key={s.code}>{s.message}</li>
          ))}
        </ul>
      )}
      {loads && (
        <div className="flex flex-col gap-3">
          {[
            { label: slotLabel(plan), v: loads[0], color: "var(--color-neutral-700)" },
            { label: easier, v: loads[1], color: LOAD_COLOR },
          ].map((x) => (
            <div key={x.label}>
              <p className="mb-1 flex items-baseline justify-between text-sm">
                <span>{x.label}</span>
                <span className="text-[13px] text-neutral-400">
                  load <span className="font-num text-lg leading-none text-neutral-100">~{x.v}</span>
                </span>
              </p>
              <span className="block h-2.5 rounded-full" style={{ width: `${(x.v / Math.max(...loads)) * 100}%`, background: x.color }} />
            </div>
          ))}
        </div>
      )}
      <button type="button" disabled={pending} aria-busy={pending} onClick={change} className="h-12 rounded-full bg-amber-400 px-4 text-[15px] font-semibold text-neutral-950 disabled:animate-pulse disabled:opacity-60">
        Switch to {easier.toLowerCase()}
      </button>
      <div className="flex gap-2.5">
        <MoveButton plan={plan} picker={picker} className={other} />
        <button type="button" onClick={keep} className={other}>Keep it</button>
      </div>
      <p className="text-[13px] text-neutral-400">You decide. If you switch, your coach sees why in the session&apos;s note.</p>
    </section>
  );
}
