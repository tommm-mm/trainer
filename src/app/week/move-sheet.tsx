"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionState } from "@/lib/form";
import { formatDay, mondayOf } from "@/lib/dates";
import { canSwap, moveError, slotLabel, type Slot } from "@/lib/plan-edit";
import { useUndo } from "@/components/undo";
import { Sheet } from "@/components/sheet";
import { duplicatePlan, movePlan, swapPlans } from "./actions";
import { DayPicker, type PickerData } from "./day-picker";

const primary = "h-12 rounded-full bg-emerald-500 px-4 text-[15px] font-semibold text-neutral-950 disabled:opacity-50";
const secondary = "h-12 rounded-full border border-neutral-700 px-4 text-[15px] text-neutral-100 disabled:opacity-50";

/**
 * Pick a day, then move the session there (or copy it). A taken day offers a
 * swap. Ends on that day in Plan, where the week checks show.
 */
export function MoveSheet({ plan, picker, mode, onClose }: {
  plan: Slot;
  picker: PickerData;
  mode: "move" | "copy";
  onClose: () => void;
}) {
  const router = useRouter();
  const { hidden } = useUndo();
  const [to, setTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const there = to ? picker.slots.filter((s) => s.day === to && s.id !== plan.id && !hidden.has(s.id)) : [];
  const swaps = mode === "move" ? there.filter((s) => canSwap(plan, s, picker.today)) : [];
  const blocked = to && mode === "move" ? moveError(plan, to, picker.today) : null;

  const run = (action: () => Promise<ActionState>) =>
    start(async () => {
      const res = await action();
      if (res.error) return setError(res.error);
      onClose();
      router.push(`/plan?week=${mondayOf(to!)}&day=${to}`);
    });

  return (
    <Sheet
      title={mode === "move" ? "Move session" : "Duplicate session"}
      sub={`${slotLabel(plan)} · ${formatDay(plan.day)}`}
      onClose={onClose}
    >
      <DayPicker
        data={picker}
        value={to}
        current={plan.day}
        onChange={(d) => {
          setTo(d);
          setError(null);
        }}
      />
      <p className="min-h-5 text-sm text-neutral-400" aria-live="polite">
        {!to
          ? "Pick a day."
          : (blocked ?? (there.length ? `${formatDay(to)} already has ${there.map(slotLabel).join(" and ")}.` : `${formatDay(to)} is free.`))}
      </p>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {to && !blocked && (
        <div className="flex flex-col gap-2">
          {swaps.map((s, i) => (
            <button key={s.id} type="button" disabled={pending} className={i === 0 ? primary : secondary} onClick={() => run(() => swapPlans(plan.id, s.id))}>
              {pending ? "Saving…" : `Swap with ${slotLabel(s)}`}
            </button>
          ))}
          <button
            type="button"
            disabled={pending}
            className={swaps.length ? secondary : primary}
            onClick={() => run(() => (mode === "move" ? movePlan(plan.id, to) : duplicatePlan(plan.id, to)))}
          >
            {pending ? "Saving…" : mode === "copy" ? `Copy to ${formatDay(to)}` : there.length ? "Move here, keep both" : `Move to ${formatDay(to)}`}
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** Any "Move" button outside the plan row (Today's session card). */
export function MoveButton({ plan, picker, className }: { plan: Slot; picker: PickerData; className: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>Move</button>
      {open && <MoveSheet plan={plan} picker={picker} mode="move" onClose={() => setOpen(false)} />}
    </>
  );
}
