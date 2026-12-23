import Link from "next/link";
import type { Tables } from "@/lib/database.types";
import { formatDay } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { RunDetailView } from "@/components/run-detail";

type Activity = Pick<
  Tables<"activities">,
  "id" | "date" | "type" | "name" | "distance_km" | "avg_pace" | "avg_hr" | "duration_min" | "rpe" | "feeling_score" | "run_detail"
>;

const KIND: Record<string, string> = { run: "Run", gym: "Gym", cardio: "HIIT", cross: "Cross-training" };

/** The most recent session in numbers; tap for splits / laps and the two before it. */
export function LastSessionCard({ sessions }: { sessions: Activity[] }) {
  const [last, ...before] = sessions;
  if (!last) return null;
  const tiles = [
    last.avg_pace ? { label: "Pace", value: last.avg_pace } : last.duration_min ? { label: "Time", value: `${formatNumber(last.duration_min, 0)}′` } : null,
    last.avg_hr ? { label: "Avg HR", value: `${last.avg_hr}` } : null,
    last.rpe !== null ? { label: "RPE", value: `${last.rpe}` } : null,
    last.feeling_score !== null ? { label: "Feel", value: `${last.feeling_score}/10` } : null,
  ].filter((t): t is { label: string; value: string } => t !== null);
  return (
    <details className="group mb-4 rounded-2xl bg-neutral-900 p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-neutral-400">Last session · {formatDay(last.date)}</p>
          <p className="mt-1 truncate text-lg font-semibold">
            {last.name ?? KIND[last.type] ?? last.type}
            {last.distance_km ? ` · ${formatNumber(last.distance_km)} km` : ""}
          </p>
        </div>
        <span aria-hidden className="text-neutral-400 group-open:rotate-180">▾</span>
      </summary>
      {tiles.length > 0 && (
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-xl bg-neutral-950 p-2">
              <p className="text-[11px] text-neutral-400">{t.label}</p>
              <p className="text-base font-semibold tabular-nums">{t.value}</p>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-col gap-2 border-t border-neutral-800 pt-3 text-sm">
        {last.type === "run" && <RunDetailView detail={last.run_detail} />}
        {before.map((a) => (
          <p key={a.id} className="flex justify-between gap-2 text-neutral-300">
            <span className="truncate">
              {formatDay(a.date)} · {a.name ?? KIND[a.type] ?? a.type}
            </span>
            <span className="shrink-0 text-neutral-400">
              {[a.distance_km ? `${formatNumber(a.distance_km)} km` : null, a.avg_pace, a.duration_min && !a.distance_km ? `${formatNumber(a.duration_min, 0)}′` : null, a.avg_hr ? `${a.avg_hr} bpm` : null]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </p>
        ))}
      </div>
    </details>
  );
}

export type WeekBar = { label: string; done: number; target: number; text: string; color: string };

/** This week as three bars; tap for the day-by-day dots (children) and a link to Plan. */
export function WeekCard({ title, bars, children }: { title: string; bars: WeekBar[]; children: React.ReactNode }) {
  return (
    <details className="group mb-4 rounded-2xl bg-neutral-900 p-5">
      <summary className="flex cursor-pointer list-none flex-col gap-4">
        <span className="flex justify-between text-[11px] uppercase tracking-wider text-neutral-400">
          <span>{title}</span>
          <span aria-hidden className="group-open:rotate-180">▾</span>
        </span>
        <span className="flex flex-col gap-3">
          {bars.map((r) => (
            <span key={r.label} className="flex flex-col gap-1.5">
              <span className="flex items-baseline justify-between text-sm">
                <span className="text-neutral-300">{r.label}</span>
                <span className="font-num text-lg leading-none">{r.text}</span>
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-neutral-800">
                <span className="block h-full rounded-full" style={{ width: `${r.target > 0 ? Math.min(100, (r.done / r.target) * 100) : 0}%`, background: r.color }} />
              </span>
            </span>
          ))}
        </span>
      </summary>
      <div className="mt-4 flex flex-col gap-3 border-t border-neutral-800 pt-4">
        {children}
        <Link href="/plan" className="text-sm font-semibold text-emerald-400">
          Open the week on Plan ›
        </Link>
      </div>
    </details>
  );
}
