import Link from "next/link";
import { PageShell } from "@/components/bottom-nav";
import { PageHeader } from "@/components/page-header";
import { BAND_LOOK, Dial } from "@/components/dial";
import { readinessScore, WEIGHTS, type ReadinessPart } from "@/lib/readiness";
import { BASELINE_DAYS, RECENT_DAYS, type WellnessDay } from "@/lib/recovery";
import { readinessReason } from "@/lib/today-call";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatDay, todayISO } from "@/lib/dates";

const RANGES = [7, 14, 30] as const;

type Metric = { label: string; color: string; note: string; values: (number | null)[]; fmt: (v: number) => string };

// Readiness detail: the score, its parts against your usual, then HRV, resting HR, sleep, sleep score and form, day by day (7 / 14 / 30 days).
export default async function RecoveryPage({ searchParams }: PageProps<"/recovery">) {
  const { range: r } = await searchParams;
  const range = RANGES.find((n) => String(n) === r) ?? 30;
  const today = todayISO();
  const from = addDays(today, -(range - 1));
  // Each day is scored against the 28 days before its last 7.
  const history = addDays(from, -(RECENT_DAYS + BASELINE_DAYS));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wellness")
    .select("*")
    .gte("date", history)
    .lte("date", today)
    .order("date");
  const n = (v: number | null) => (v === null ? null : Number(v));
  const rows: WellnessDay[] = (data ?? []).map((d) => ({ ...d, hrv: n(d.hrv), vo2max: n(d.vo2max), ctl: n(d.ctl), atl: n(d.atl) }));
  const now = readinessScore(rows, today);
  const look = BAND_LOOK[now?.band ?? "unknown"];
  const by = new Map((data ?? []).map((d) => [d.date, d]));
  const days = Array.from({ length: range }, (_, i) => addDays(from, i));
  const scores = days.map((d) => {
    const r = readinessScore(rows, d);
    return r && r.date === d ? r : null;
  });
  const known = scores.filter((r) => r !== null).map((r) => r.score);
  const avg = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;
  const pick = (f: (d: NonNullable<ReturnType<typeof by.get>>) => number | null) =>
    days.map((d) => {
      const row = by.get(d);
      return row ? f(row) : null;
    });
  const r1 = (v: number) => (Math.round(v * 10) / 10).toString().replace("-", "−");
  const metrics: Metric[] = [
    { label: "HRV (ms)", color: "#34d399", note: "Higher is better.", values: pick((d) => (d.hrv === null ? null : Number(d.hrv))), fmt: (v) => `${Math.round(v)}` },
    { label: "Resting HR (bpm)", color: "#60a5fa", note: "Lower is better; +5 over your normal is a warning.", values: pick((d) => d.resting_hr), fmt: (v) => `${Math.round(v)}` },
    { label: "Sleep (h)", color: "#a78bfa", note: "Under 6 h on 2 of 3 nights is a warning.", values: pick((d) => (d.sleep_s === null ? null : d.sleep_s / 3600)), fmt: r1 },
    { label: "Sleep score", color: "#c084fc", note: "Garmin, 0–100.", values: pick((d) => d.sleep_score), fmt: (v) => `${Math.round(v)}` },
    {
      label: "Form (fitness − fatigue)",
      color: "#fbbf24",
      note: "Negative = training harder than your fitness absorbs; −10 to −30 is normal while building. Bar height = distance below zero.",
      values: pick((d) => (d.ctl === null || d.atl === null ? null : Number(d.ctl) - Number(d.atl))),
      fmt: r1,
    },
  ];

  return (
    <PageShell active="/" tint={look.tint}>
      <PageHeader
        back={{ href: "/", label: "Today" }}
        eyebrow={formatDay(now?.date ?? today)}
        title="Readiness"
      />
      {error && <p className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">Couldn&apos;t load data: {error.message}</p>}

      <section className="mb-5 flex items-center gap-5">
        <Dial size={148} stroke={13} pct={now?.score ?? 0} color={look.color} value={now ? String(now.score) : "–"} label={`Readiness ${now?.score ?? "unknown"}, ${look.word}`}>
          <span className="mt-1 text-sm font-semibold" style={{ color: look.color }}>{look.word}</span>
        </Dial>
        <p className="min-w-0 flex-1 text-lg font-bold leading-snug">{now ? readinessReason(now) : "No Garmin data from last night yet."}</p>
      </section>

      {now && (
        <section className="mb-5 flex flex-col gap-4 rounded-2xl bg-neutral-900 p-5">
          {now.parts.map((p) => (
            <Part key={p.key} p={p} />
          ))}
          <p className="text-[13px] text-neutral-400">
            Further right is better. The lighter stretch is your usual range for HRV and resting heart rate, and a good score for sleep and form. The % is
            each part&apos;s weight in the score.
          </p>
        </section>
      )}

      <nav aria-label="Range" className="mb-4 grid grid-cols-3 gap-1 rounded-full bg-neutral-900 p-1">
        {RANGES.map((n) => (
          <Link
            key={n}
            href={`/recovery?range=${n}`}
            scroll={false}
            aria-current={n === range ? "page" : undefined}
            className={`flex h-10 items-center justify-center rounded-full text-sm font-semibold ${n === range ? "bg-neutral-100 text-neutral-950" : "text-neutral-400"}`}
          >
            {n} days
          </Link>
        ))}
      </nav>

      <section className="mb-4 flex flex-col gap-3 rounded-2xl bg-neutral-900 p-5">
        <h2 className="flex items-baseline justify-between text-base font-semibold">
          Readiness by day
          {avg !== null && <span className="text-[13px] font-normal text-neutral-400">average {avg}</span>}
        </h2>
        <ol className={`flex h-32 items-end ${range > 14 ? "gap-0.5" : "gap-1.5"}`}>
          {scores.map((r, i) => (
            <li key={days[i]} aria-label={`${formatDay(days[i])}: ${r?.score ?? "no data"}`} className="flex h-full min-w-0 flex-1 flex-col justify-end">
              {range <= 14 && <span className="font-num mb-1 text-center text-[13px] text-neutral-300">{r?.score ?? ""}</span>}
              <span
                className="block rounded"
                style={{ height: r ? `${r.score * 0.8}%` : 2, background: r ? BAND_LOOK[r.band].color : "var(--color-neutral-800)", opacity: days[i] === today ? 1 : 0.6 }}
              />
            </li>
          ))}
        </ol>
        <p className="text-[13px] text-neutral-400">80+ ready · 60–79 good · 40–59 easy · under 40 rest</p>
      </section>

      <div className="flex flex-col gap-4">
        {metrics.map((m) => (
          <Bars key={m.label} m={m} />
        ))}
      </div>
    </PageShell>
  );
}

/** One part of the score on a 0–100 line (50 = your usual for HRV and resting HR). */
function Part({ p }: { p: ReadinessPart }) {
  const own = p.key === "hrv" || p.key === "rhr";
  const [lo, hi] = own ? [25, 75] : [60, 100];
  const color = p.score >= 60 ? BAND_LOOK.good.color : p.score >= 40 ? (own ? BAND_LOOK.good.color : BAND_LOOK.easy.color) : p.score >= 25 ? BAND_LOOK.easy.color : BAND_LOOK.rest.color;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-medium">
          {p.label} <span className="text-[13px] font-normal text-neutral-400">{Math.round(WEIGHTS[p.key] * 100)}%</span>
        </span>
        <span>
          <span className="font-num text-[22px] leading-none">{p.value}</span> <span className="text-[13px] text-neutral-400">{p.vs}</span>
        </span>
      </p>
      <div role="img" aria-label={`${p.label}: ${p.score} out of 100`} className="relative h-2.5 rounded-full bg-neutral-800">
        <span className="absolute inset-y-0 rounded-full bg-neutral-700" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
        <span className="absolute -top-1 -ml-[9px] h-[18px] w-[18px] rounded-full border-[3px] border-neutral-900" style={{ left: `${Math.min(97, Math.max(3, p.score))}%`, background: color }} />
      </div>
    </div>
  );
}

/** One bar per day (gaps for days without data), today in white. */
function Bars({ m }: { m: Metric }) {
  const nums = m.values.filter((v): v is number => v !== null);
  const mag = nums.map(Math.abs);
  const hi = Math.max(...mag, 1);
  const lo = Math.min(...mag, hi) * 0.8;
  const last = [...m.values].reverse().find((v): v is number => v !== null);
  const avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-neutral-900 p-4">
      <p className="flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-semibold">{m.label}</span>
        <span className="text-[13px] text-neutral-400">
          last <b className="text-neutral-100">{last !== undefined ? m.fmt(last) : "–"}</b> · avg {avg !== null ? m.fmt(avg) : "–"}
        </span>
      </p>
      <div role="img" aria-label={`${m.label}, day by day`} className="flex h-24 items-end gap-0.5">
        {m.values.map((v, i) => (
          <span
            key={i}
            className="flex-1 rounded-t"
            style={{
              height: v === null ? "2px" : `${15 + ((Math.abs(v) - lo) / (hi - lo || 1)) * 85}%`,
              background: v === null ? "#2a363c" : i === m.values.length - 1 ? "#f5f5f5" : m.color,
              opacity: v === null || i === m.values.length - 1 ? 1 : 0.75,
            }}
          />
        ))}
      </div>
      <p className="text-xs text-neutral-400">{m.note}</p>
    </section>
  );
}
