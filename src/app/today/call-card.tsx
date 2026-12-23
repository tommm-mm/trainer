import Link from "next/link";
import type { Tables } from "@/lib/database.types";
import type { TodayAction } from "@/lib/gym/today";
import type { Call } from "@/lib/today-call";
import type { PickerData } from "../week/day-picker";
import { MoveButton } from "../week/move-sheet";

export const cta = "flex h-12 flex-1 items-center justify-center rounded-full bg-emerald-500 px-4 text-[15px] font-semibold text-neutral-950";
export const ghost = "flex h-12 items-center justify-center rounded-full bg-neutral-800 px-6 text-[15px] font-semibold text-neutral-100";

/** What today means for you, and the one thing to do about it. */
export function CallCard({ call, action, plan, picker, stale, signals }: {
  call: Call;
  action: TodayAction | null;
  plan: Tables<"weekly_plans"> | null;
  picker: PickerData;
  /** The score is from the night before last. */
  stale: boolean;
  signals: { code: string; message: string }[];
}) {
  let buttons: React.ReactNode = null;
  if (action?.kind === "resume") buttons = <Link href="/gym" className={cta}>Resume</Link>;
  if (action?.kind === "gym") buttons = <Link href={`/gym?template=${action.templateId}`} className={cta}>Start workout</Link>;
  if (action?.kind === "plan") {
    const gym = action.planKind === "gym";
    buttons = (
      <>
        <Link
          href={gym ? `/gym?plan=${action.planId}${action.templateId ? `&template=${action.templateId}` : ""}` : `/plan?week=${picker.weeks[0]}&day=${picker.today}`}
          className={cta}
        >
          {gym ? "Start workout" : `See ${action.label.toLowerCase()}`}
        </Link>
        {plan && <MoveButton plan={plan} picker={picker} className={ghost} />}
      </>
    );
  }
  return (
    <section className="mb-5 flex flex-col gap-4 rounded-2xl bg-neutral-900 p-5">
      <div>
        <h2 className="text-xl font-bold leading-tight">{call.title}</h2>
        <p className="mt-1.5 text-[15px] leading-snug text-neutral-300">{call.text}</p>
        {stale && <p className="mt-1.5 text-[13px] text-neutral-400">Last night hasn&apos;t synced yet, so this uses the night before.</p>}
      </div>
      {signals.length > 0 && (
        <ul className="flex flex-col gap-1 text-[13px] text-amber-200">
          {signals.map((s) => (
            <li key={s.code}>{s.message}</li>
          ))}
        </ul>
      )}
      {buttons && <div className="flex gap-2.5">{buttons}</div>}
    </section>
  );
}
