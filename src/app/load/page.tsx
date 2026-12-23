import { PageShell } from "@/components/bottom-nav";
import { DaySessions } from "@/components/day-sessions";
import { Dial, LOAD_COLOR, LOAD_TINT } from "@/components/dial";
import { LoadMeters } from "@/components/load-meters";
import { PageHeader } from "@/components/page-header";
import { formatDay, weekDays } from "@/lib/dates";
import { dayLoad, dayPct, dayTotal } from "@/lib/day-load";
import { plannedLoad } from "@/lib/load";
import { loadWeek } from "../week/load";

// Load detail: today done vs planned, the week day by day, and the season's weekly target.
export default async function LoadPage() {
  const w = await loadWeek(undefined);
  const { today, monday, plans, weekLoad, seasonWeek } = w;
  if (!weekLoad) {
    return (
      <PageShell active="/">
        <PageHeader back={{ href: "/", label: "Today" }} title="Load" />
        <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">Couldn&apos;t load your sessions. Try again in a moment.</p>
      </PageShell>
    );
  }
  const cal = weekLoad.athlete.calibration;
  const days = weekDays(monday).map((d) => ({ d, ...dayLoad(d, plans, weekLoad.sessions, cal) }));
  const t = days.find((x) => x.d === today)!;
  const max = Math.max(1, ...days.map((x) => Math.max(x.done, x.planned)));
  const doneWeek = days.reduce((s, x) => s + x.done, 0);

  return (
    <PageShell active="/" tint={LOAD_TINT}>
      <PageHeader back={{ href: "/", label: "Today" }} eyebrow={formatDay(today)} title="Load" />

      <section className="mb-5 flex items-center gap-5">
        <Dial size={148} stroke={13} pct={dayPct(t)} color={LOAD_COLOR} value={String(t.done)} label={`Load today: ${t.done} done, about ${t.left} to go`}>
          <span className="mt-1 text-sm font-semibold" style={{ color: LOAD_COLOR }}>{t.left > 0 ? `of ~${dayTotal(t)}` : "today"}</span>
        </Dial>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-snug">{t.left > 0 ? `About ${t.left} to go today` : t.done > 0 ? "Today's work is done" : "Nothing planned today"}</h2>
          <p className="mt-1.5 text-sm text-neutral-300">{t.left > 0 ? "Planned load is an estimate from your last 6 weeks." : t.done > 0 ? "Now recover." : "Rest is part of the plan."}</p>
        </div>
      </section>

      <section className="mb-5">
        <h2 className="mb-2 text-base font-semibold">Today</h2>
        <DaySessions
          plans={plans.filter((p) => p.day === today)}
          sessions={weekLoad.sessions.filter((s) => s.date === today)}
          calibration={cal}
          templateName={w.templateName}
        />
        {t.done === 0 && t.planned === 0 && <p className="text-sm text-neutral-400">No sessions.</p>}
      </section>

      <section className="mb-4 flex flex-col gap-4 rounded-2xl bg-neutral-900 p-5">
        <h2 className="flex items-baseline justify-between text-base font-semibold">
          This week
          <span className="text-[13px] font-normal text-neutral-400">{doneWeek} done</span>
        </h2>
        <ol className="flex h-44 items-end gap-2">
          {days.map((x, i) => {
            const past = x.d < today;
            const h = (v: number) => `${(v / max) * 100}%`;
            return (
              <li key={x.d} aria-label={`${formatDay(x.d)}: ${x.done} done, ${x.planned} planned`} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1">
                <span className="flex w-full flex-1 flex-col justify-end">
                  <span className={`font-num mb-1 text-center text-sm ${x.d === today ? "text-white" : "text-neutral-400"}`}>
                    {past || x.done >= x.planned ? x.done || "–" : x.planned}
                  </span>
                  <span className="relative block w-full overflow-hidden rounded-md bg-neutral-700" style={{ height: `calc((100% - 24px) * ${Math.max(x.done, x.planned) / max})`, minHeight: 3 }}>
                    <span className="absolute inset-x-0 bottom-0" style={{ height: x.done ? `${(x.done / Math.max(x.done, x.planned)) * 100}%` : h(0), background: LOAD_COLOR }} />
                  </span>
                </span>
                <span className={`text-[13px] ${x.d === today ? "font-semibold text-white" : "text-neutral-400"}`}>{"MTWTFSS"[i]}</span>
              </li>
            );
          })}
        </ol>
        <p className="text-[13px] text-neutral-400">Blue is done, grey is planned and not done.</p>
      </section>

      <section className="mb-4 rounded-2xl bg-neutral-900 p-5">
        <h2 className="mb-3 text-base font-semibold">Against the season plan</h2>
        <LoadMeters
          done={weekLoad.loads.get(monday)}
          planned={seasonWeek ? plannedLoad(seasonWeek.week, cal) : null}
          zones={weekLoad.zones.get(monday)}
          focus={seasonWeek?.block.focus}
          finished={false}
        />
      </section>
      <p className="px-1 text-[13px] text-neutral-400">
        Load is minutes × effort (RPE). An 8 km easy run is about {Math.round(8 * cal.easy_min_per_km * cal.easy_rpe)}, a gym session about {Math.round(cal.gym_min * cal.gym_rpe)}.
      </p>
    </PageShell>
  );
}
