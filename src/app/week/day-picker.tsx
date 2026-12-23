"use client";

import { useState } from "react";
import { formatDay, formatWeekRange, mondayOf, weekDays } from "@/lib/dates";
import { useUndo } from "@/components/undo";
import { sessionKind } from "@/lib/sessions";
import { slotLabel, type Slot } from "@/lib/plan-edit";

/** What the pickers need to know about the days around the week on screen. */
export type PickerData = { today: string; weeks: string[]; slots: Slot[] };

const DOT: Record<string, string> = {
  run: "bg-emerald-400",
  gym: "bg-sky-400",
  cross: "bg-violet-400",
  other: "bg-neutral-500",
};

/** One week of days with a dot per planned session; ‹ › changes week. */
export function DayPicker({ data, value, current, onChange }: {
  data: PickerData;
  value: string | null;
  /** The day the session is on now: outlined, and always allowed in the edit sheet. */
  current?: string;
  onChange: (day: string) => void;
}) {
  const { today, weeks } = data;
  const { hidden } = useUndo();
  const slots = data.slots.filter((s) => !hidden.has(s.id));
  const [i, setI] = useState(() => Math.max(0, weeks.indexOf(mondayOf(value ?? current ?? today))));
  const arrow = "flex h-11 w-11 items-center justify-center rounded-full bg-neutral-800 text-lg disabled:opacity-30";

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className={arrow} disabled={i === 0} onClick={() => setI(i - 1)} aria-label="Previous week">‹</button>
        <span className="text-sm text-neutral-300">{i === 0 ? "This week" : i === 1 ? "Next week" : formatWeekRange(weeks[i])}</span>
        <button type="button" className={arrow} disabled={i === weeks.length - 1} onClick={() => setI(i + 1)} aria-label="Next week">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {weekDays(weeks[i]).map((d, k) => {
          const on = d === value;
          const there = slots.filter((s) => s.day === d);
          return (
            <button
              key={d}
              type="button"
              disabled={d < today}
              aria-pressed={on}
              aria-label={`${formatDay(d)}${there.length ? `, ${there.map(slotLabel).join(", ")}` : ", free"}`}
              onClick={() => onChange(d)}
              className={`flex h-16 flex-col items-center justify-center gap-0.5 rounded-xl disabled:opacity-30 ${
                on ? "bg-emerald-500 text-neutral-950" : "bg-neutral-800"
              } ${d === current && !on ? "ring-1 ring-neutral-500" : ""}`}
            >
              <span className={`text-[11px] ${on ? "" : "text-neutral-400"}`}>{"MTWTFSS"[k]}</span>
              <span className="text-[15px] font-semibold tabular-nums">{Number(d.slice(8))}</span>
              <span className="flex h-1.5 gap-0.5">
                {there.slice(0, 3).map((s) => (
                  <span key={s.id} className={`h-1.5 w-1.5 rounded-full ${on ? "bg-neutral-950" : DOT[sessionKind(s.session_type)]}`} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
