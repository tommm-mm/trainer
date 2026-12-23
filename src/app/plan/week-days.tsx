"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useTransition } from "react";
import type { DayState } from "../week/load";

export type CalendarDay = { day: string; state: DayState; label: string; travel: string | null };

const DOT: Record<DayState, string> = {
  done: "h-2.5 w-2.5 bg-emerald-400",
  changed: "h-2.5 w-2.5 bg-amber-400",
  proposed: "h-2.5 w-2.5 border-2 border-dashed border-emerald-500",
  planned: "h-2.5 w-2.5 border-2 border-neutral-500",
  missed: "h-2.5 w-2.5 bg-red-400",
  rest: "h-2.5 w-2.5",
};
const LEGEND: DayState[] = ["done", "planned", "changed", "proposed", "missed"];
const SWIPE_PX = 50;

/**
 * The week strip and the open day. All seven days are already on the phone, so
 * a tap switches at once (the URL follows, for reloads and links). Swiping the
 * strip changes week.
 */
export function WeekDays({ days, today, fallback, prev, next, children }: {
  days: CalendarDay[];
  today: string;
  /** The open day when the URL has none for this week. */
  fallback: string;
  prev: string;
  next: string;
  /** One card per day, in order. */
  children: React.ReactNode[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const touch = useRef<{ x: number; y: number } | null>(null);
  const asked = params.get("day");
  const day = days.some((d) => d.day === asked) ? asked : fallback;

  const open = (d: string) => {
    const q = new URLSearchParams({ week: days[0].day, day: d });
    window.history.replaceState(null, "", `/plan?${q}`);
  };

  return (
    <div className={pending ? "animate-pulse" : ""} aria-busy={pending}>
      <nav
        aria-label="Days"
        className="mb-2 grid touch-pan-y grid-cols-7 gap-1 rounded-2xl bg-neutral-900 p-2"
        onTouchStart={(e) => {
          touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
        }}
        onTouchEnd={(e) => {
          const from = touch.current;
          touch.current = null;
          if (!from || pending) return;
          const dx = e.changedTouches[0].clientX - from.x;
          const dy = e.changedTouches[0].clientY - from.y;
          if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < 2 * Math.abs(dy)) return;
          start(() => router.push(dx < 0 ? next : prev, { scroll: false }));
        }}
      >
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            onClick={() => open(d.day)}
            aria-current={d.day === day ? "date" : undefined}
            className={`flex min-w-0 flex-col items-center gap-1 rounded-xl py-2 ${d.day === day ? "bg-neutral-800" : ""} ${d.day === today ? "ring-1 ring-emerald-400" : ""}`}
          >
            <span className="text-[11px] text-neutral-400">{"MTWTFSS"[i]}</span>
            <span className="text-[15px] font-semibold tabular-nums">{Number(d.day.slice(8))}</span>
            <span className={`rounded-full ${DOT[d.state]}`} />
            <span className="w-full truncate px-0.5 text-center text-[10px] text-neutral-300">
              {d.travel && <span aria-label={d.travel}>✈ </span>}
              {d.label}
            </span>
          </button>
        ))}
      </nav>
      <p className="mb-4 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px] text-neutral-400">
        {LEGEND.map((state) => (
          <span key={state} className="flex items-center gap-1.5">
            <span className={`rounded-full ${DOT[state]}`} />
            {state}
          </span>
        ))}
      </p>
      {children[days.findIndex((d) => d.day === day)]}
    </div>
  );
}
