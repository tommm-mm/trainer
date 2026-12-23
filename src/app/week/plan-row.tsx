"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import type { Tables } from "@/lib/database.types";
import { sessionKind, sessionLabel } from "@/lib/sessions";
import { formatNumber } from "@/lib/format";
import { StatusChip } from "@/components/status-chip";
import { useUndo } from "@/components/undo";
import { btnSmall } from "@/components/ui";
import { approvePlan, completePlan } from "./actions";
import type { PickerData } from "./day-picker";
import { MoveSheet } from "./move-sheet";
import { SessionSheet, type TemplateOption } from "./session-sheet";

export type PlanTemplate = TemplateOption & { exercises: string[] };

const btn = `${btnSmall} h-10 px-4`;

const KIND_DOT: Record<string, string> = {
  run: "bg-emerald-400",
  gym: "bg-sky-400",
  cross: "bg-violet-400",
  other: "bg-neutral-500",
};

export function PlanRow({
  plan,
  templates,
  picker,
}: {
  plan: Tables<"weekly_plans">;
  templates: PlanTemplate[];
  picker: PickerData;
}) {
  const [sheet, setSheet] = useState<"edit" | "move" | "copy" | null>(null);
  const { hidden, showError } = useUndo();
  // Approve / Done show at once; a failed save puts the old status back.
  const [status, setStatus] = useOptimistic(plan.status);
  const [pending, start] = useTransition();
  const save = (next: "approved" | "completed", action: (id: string) => Promise<void>) =>
    start(async () => {
      setStatus(next);
      try {
        await action(plan.id);
      } catch {
        showError("Couldn't save. Check your connection and try again.");
      }
    });
  const kind = sessionKind(plan.session_type);

  if (hidden.has(plan.id)) return null;

  const template = templates.find((t) => t.id === plan.template_id) ?? null;
  const target = [
    plan.target_distance_km ? `${formatNumber(plan.target_distance_km)} km` : null,
    plan.target_sets ? `${plan.target_sets} sets` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="rounded-lg bg-neutral-950/60 p-3">
      <button type="button" onClick={() => setSheet("edit")} className="flex w-full items-start justify-between gap-2 text-left">
        <span className="min-w-0">
          <span className="flex items-center gap-2 text-sm font-medium">
            <span className={`h-2 w-2 shrink-0 rounded-full ${KIND_DOT[kind]}`} />
            {sessionLabel(plan.session_type)}
            {target && (
              <span className="font-normal text-neutral-400">{target}</span>
            )}
          </span>
          {template && (
            <span className="mt-1 block text-xs text-neutral-400">
              <span className="text-neutral-300">{template.name}:</span> {template.exercises.join(" · ")}
            </span>
          )}
          {plan.notes && (
            <span className="mt-1 block text-xs text-neutral-400">{plan.notes}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <StatusChip status={status} />
          <span className="text-xs text-emerald-400">Edit ›</span>
        </span>
      </button>

      {status !== "completed" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {status === "proposed" && (
            <button type="button" disabled={pending} className={btn} onClick={() => save("approved", approvePlan)}>
              Approve
            </button>
          )}
          {kind === "gym" && (
            <Link
              href={`/gym?plan=${plan.id}${plan.template_id ? `&template=${plan.template_id}` : ""}`}
              className="flex h-10 items-center rounded-full bg-emerald-500 px-4 text-xs font-semibold text-neutral-950"
            >
              Start workout
            </Link>
          )}
          <button type="button" className={btn} onClick={() => setSheet("move")}>
            Move
          </button>
          {kind === "run" && (
            <Link href={`/log?plan=${plan.id}`} className={`${btn} flex items-center`}>
              Log it
            </Link>
          )}
          <button type="button" disabled={pending} className={btn} onClick={() => save("completed", completePlan)}>
            Done
          </button>
        </div>
      )}

      {sheet === "edit" && (
        <SessionSheet
          plan={plan}
          day={plan.day}
          templates={templates}
          picker={picker}
          onDuplicate={() => setSheet("copy")}
          onClose={() => setSheet(null)}
        />
      )}
      {(sheet === "move" || sheet === "copy") && (
        <MoveSheet plan={plan} picker={picker} mode={sheet} onClose={() => setSheet(null)} />
      )}
    </div>
  );
}
