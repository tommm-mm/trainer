"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useUndo } from "@/components/undo";
import { formatDay } from "@/lib/dates";
import { slotLabel, type Slot } from "@/lib/plan-edit";
import { approvePlan } from "../week/actions";

/** One thing that needs you: a single line until you tap it, then dealt with right here. */
export function NeedCard({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <details name="needs-you" className="group rounded-2xl bg-neutral-900">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{title}</span>
          <span className="block truncate text-sm text-neutral-400">{sub}</span>
        </span>
        <span aria-hidden className="text-neutral-400 group-open:rotate-180">▾</span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-neutral-800 p-4">{children}</div>
    </details>
  );
}

/** A tap that saves in place; a failure shows a message instead of the error screen. */
export function InlineButton({ action, className, children }: { action: () => Promise<void>; className: string; children: React.ReactNode }) {
  const { showError } = useUndo();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      className={`${className} disabled:animate-pulse disabled:opacity-60`}
      onClick={() =>
        start(async () => {
          try {
            await action();
          } catch {
            showError("Couldn't save. Check your connection and try again.");
          }
        })
      }
    >
      {children}
    </button>
  );
}

export type ProposedWeek = { monday: string; title: string; sessions: Slot[]; warnings: { severity: string; message: string }[] | null };

/**
 * Sessions your coach proposes, week by week. Approve one by one here;
 * approving a whole week stays on Plan, next to that week's checks.
 */
export function ProposedSessions({ weeks }: { weeks: ProposedWeek[] }) {
  return weeks.map((w) => (
    <div key={w.monday} className="flex flex-col gap-3">
      <p className="text-xs uppercase tracking-wide text-neutral-400">{w.title}</p>
      {w.sessions.map((s) => (
        <div key={s.id} className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">
              {formatDay(s.day)} · {slotLabel(s)}
            </p>
            {s.notes && <p className="text-xs text-neutral-400">{s.notes}</p>}
          </div>
          <InlineButton action={approvePlan.bind(null, s.id)} className="h-10 shrink-0 rounded-full bg-emerald-500 px-4 text-xs font-semibold text-neutral-950">
            Approve
          </InlineButton>
        </div>
      ))}
      {w.warnings?.map((c, i) => (
        <p key={i} className={`text-xs ${c.severity === "red" ? "text-red-300" : "text-amber-200"}`}>
          {c.severity === "red" ? "✕" : "!"} {c.message}
        </p>
      ))}
      <Link href={`/plan?week=${w.monday}`} className="text-sm font-semibold text-emerald-400">
        {w.warnings ? "Open the week ›" : "Open the week and its checks ›"}
      </Link>
    </div>
  ));
}
