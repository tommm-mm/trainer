import Link from "next/link";
import { BAND_LOOK, Dial, LOAD_COLOR, SLEEP_COLOR } from "@/components/dial";
import { dayPct, dayTotal, type DayLoad } from "@/lib/day-load";
import type { Readiness } from "@/lib/readiness";

/** Top of Today: readiness, today's load and last night's sleep. Tap one for the detail. */
export function Dials({ r, load }: { r: Readiness | null; load: DayLoad | null }) {
  const look = BAND_LOOK[r?.band ?? "unknown"];
  const sleep = r?.parts.find((p) => p.key === "sleep") ?? null;
  const items = [
    { href: "/recovery", name: "Readiness", sub: look.word, pct: r?.score ?? 0, color: look.color, value: r ? String(r.score) : "–" },
    {
      href: "/load",
      name: "Load",
      sub: !load ? "No data" : load.left > 0 ? `of ~${dayTotal(load)} today` : load.done > 0 || load.planned > 0 ? "all done" : "rest day",
      pct: load ? dayPct(load) : 0,
      color: LOAD_COLOR,
      value: load ? String(load.done) : "–",
    },
    { href: "/recovery", name: "Sleep", sub: sleep?.value ?? "No data", pct: sleep?.score ?? 0, color: SLEEP_COLOR, value: sleep ? String(sleep.score) : "–" },
  ];
  return (
    <nav aria-label="Today's numbers" className="mb-4 grid grid-cols-3 gap-2">
      {items.map((i) => (
        <Link key={i.name} href={i.href} className="flex min-w-0 flex-col items-center rounded-2xl py-1 text-center">
          <Dial size={104} stroke={9} pct={i.pct} color={i.color} value={i.value} label={`${i.name} ${i.value}, ${i.sub}`} />
          <span className="mt-1.5 text-[15px] font-semibold">{i.name}</span>
          <span className="text-[13px] text-neutral-400">{i.sub}</span>
        </Link>
      ))}
    </nav>
  );
}
