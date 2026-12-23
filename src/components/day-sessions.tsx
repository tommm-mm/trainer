import { LOAD_COLOR } from "@/components/dial";
import type { Tables } from "@/lib/database.types";
import { sessionEstimate } from "@/lib/day-load";
import type { LoadCalibration } from "@/lib/load";
import type { SessionLoad } from "@/lib/metrics";
import { slotLabel } from "@/lib/plan-edit";
import { sessionKind } from "@/lib/sessions";

const DONE: Record<string, string> = { run: "Run", gym: "Gym", cardio: "HIIT", cross: "Bike or swim" };
/** Activity type a completed plan of this kind shows up as. */
const TYPE: Record<string, string> = { run: "run", gym: "gym", cross: "cross" };

/** One day, done sessions first, then what's still open; tap an open one for the coach's note. */
export function DaySessions({ plans, sessions, calibration, templateName }: {
  plans: Tables<"weekly_plans">[];
  sessions: SessionLoad[];
  calibration: LoadCalibration | null;
  templateName: Map<string, string>;
}) {
  const mine = plans.filter((p) => p.status !== "proposed");
  const open = mine.filter((p) => p.status !== "completed");
  // Ticked by hand, with nothing synced for it.
  const ticked = mine.filter((p) => p.status === "completed" && !sessions.some((s) => s.type === TYPE[sessionKind(p.session_type)]));
  return (
    <ul className="flex flex-col gap-2">
      {sessions.map((s, i) => (
        <Row key={i} done title={DONE[s.type] ?? "Other"} sub={`Done, ${Math.round(s.minutes)} min, effort ${Math.round(s.rpe * 10) / 10}`} load={String(Math.round(s.load))} />
      ))}
      {ticked.map((p) => (
        <Row key={p.id} done title={slotLabel(p)} sub="Done, ticked by hand" load="–" />
      ))}
      {open.map((p) => {
        const est = calibration ? sessionEstimate(p, calibration) : null;
        const tpl = p.template_id ? templateName.get(p.template_id) : null;
        return <Row key={p.id} title={slotLabel(p)} sub={["Planned", tpl].filter(Boolean).join(", ")} load={est === null ? "–" : `~${est}`} note={p.notes} />;
      })}
    </ul>
  );
}

function Row({ title, sub, load, done, note }: { title: string; sub: string; load: string; done?: boolean; note?: string | null }) {
  const line = (
    <>
      <span
        aria-hidden
        className="h-2.5 w-2.5 shrink-0 rounded-full border-2"
        style={{ borderColor: LOAD_COLOR, background: done ? LOAD_COLOR : "transparent" }}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        <span className="block truncate text-[13px] text-neutral-400">{sub}{note ? " · coach's note ▾" : ""}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="font-num block text-[22px] leading-6">{load}</span>
        <span className="block text-[13px] text-neutral-400">load</span>
      </span>
    </>
  );
  return (
    <li className="rounded-2xl bg-neutral-900">
      {note ? (
        <details>
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">{line}</summary>
          <p className="border-t border-neutral-800 px-4 py-3 text-sm leading-relaxed text-neutral-300">{note}</p>
        </details>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">{line}</div>
      )}
    </li>
  );
}
