"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Tables } from "@/lib/database.types";
import { formatDay, mondayOf } from "@/lib/dates";
import { SESSION_TYPES, sessionKind, sessionLabel } from "@/lib/sessions";
import { fieldsFor, slotLabel, stepValue } from "@/lib/plan-edit";
import { btnDanger, inputCls, labelCls } from "@/components/ui";
import { Sheet } from "@/components/sheet";
import { addPlan, deletePlan, updatePlan } from "./actions";
import { DayPicker, type PickerData } from "./day-picker";

export type TemplateOption = { id: string; name: string };

const GROUPS = [
  { kind: "run", label: "Run" },
  { kind: "gym", label: "Gym" },
  { kind: "cross", label: "Cross-training" },
  { kind: "other", label: "Other" },
] as const;

/** Add a session (no `plan`) or edit one: only the fields its type needs. */
export function SessionSheet({ plan, day: startDay, templates, picker, onDuplicate, onClose }: {
  plan?: Tables<"weekly_plans">;
  day: string;
  templates: TemplateOption[];
  picker: PickerData;
  onDuplicate?: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [type, setType] = useState(plan?.session_type ?? "easy_run");
  const [day, setDay] = useState(startDay);
  const [km, setKm] = useState(plan?.target_distance_km != null ? String(plan.target_distance_km) : "");
  const [sets, setSets] = useState(plan?.target_sets != null ? String(plan.target_sets) : "");
  const [template, setTemplate] = useState(plan?.template_id ?? "");
  const [notes, setNotes] = useState(plan?.notes ?? "");
  const [pickDay, setPickDay] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const show = fieldsFor(type, plan);
  // The coach names sessions freely ("fartlek"): keep that name as a choice.
  const custom = plan && !SESSION_TYPES.some((s) => s.value === plan.session_type) ? plan.session_type : null;
  const done = plan?.status === "completed";
  const there = picker.slots.filter((s) => s.day === day && s.id !== plan?.id);

  const save = () =>
    start(async () => {
      const form = new FormData();
      if (plan) form.set("id", plan.id);
      form.set("day", day);
      form.set("session_type", type);
      form.set("target_distance_km", show.km ? km : "");
      form.set("target_sets", show.sets ? sets : "");
      form.set("template_id", show.template ? template : "");
      form.set("notes", notes);
      const res = await (plan ? updatePlan : addPlan)({ error: null }, form);
      if (res.error) return setError(res.error);
      onClose();
      if (day !== startDay) router.push(`/plan?week=${mondayOf(day)}&day=${day}`);
    });

  return (
    <Sheet title={plan ? "Edit session" : "Add session"} sub={plan ? sessionLabel(plan.session_type) : undefined} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="flex flex-col gap-2.5">
          {GROUPS.map((g) => (
            <div key={g.kind} role="group" aria-label={g.label}>
              <p className="mb-1 text-xs text-neutral-400">{g.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ...(custom && sessionKind(custom) === g.kind ? [{ value: custom, label: sessionLabel(custom) }] : []),
                  ...SESSION_TYPES.filter((s) => s.kind === g.kind),
                ].map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    aria-pressed={type === s.value}
                    onClick={() => setType(s.value)}
                    className={`h-10 rounded-full px-3.5 text-sm ${
                      type === s.value ? "bg-emerald-500 font-semibold text-neutral-950" : "bg-neutral-800 text-neutral-200"
                    }`}
                  >
                    {s.label.replace(/^Gym – /, "").replace(/^./, (c) => c.toUpperCase())}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {show.km && <Stepper label="Distance (km)" value={km} onChange={setKm} max={200} inputMode="decimal" />}
        {show.template && (
          <label className={labelCls}>
            Workout
            <select value={template} onChange={(e) => setTemplate(e.target.value)} className={inputCls}>
              <option value="">None</option>
              {template && !templates.some((t) => t.id === template) && <option value={template}>Archived workout</option>}
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
        )}
        {show.sets && <Stepper label="Sets (optional)" value={sets} onChange={setSets} max={100} inputMode="numeric" />}

        {!done && (
          <div>
            <p className="mb-1 text-xs text-neutral-400">Day</p>
            {pickDay ? (
              <>
                <DayPicker data={picker} value={day} current={plan?.day} onChange={setDay} />
                {there.length > 0 && (
                  <p className="mt-2 text-sm text-neutral-400">Also that day: {there.map(slotLabel).join(", ")}.</p>
                )}
              </>
            ) : (
              <button type="button" onClick={() => setPickDay(true)} className="flex h-11 w-full items-center justify-between rounded-lg border border-neutral-800 px-3 text-base">
                {formatDay(day)}
                <span className="text-sm text-emerald-400">Change</span>
              </button>
            )}
          </div>
        )}

        <label className={labelCls}>
          Notes
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
        </label>

        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <button disabled={pending} className="h-12 rounded-full bg-emerald-500 text-[15px] font-semibold text-neutral-950 disabled:opacity-50">
          {pending ? "Saving…" : !plan ? "Add session" : plan.status === "proposed" ? "Save and approve" : "Save"}
        </button>
      </form>

      {plan && (
        <div className="flex items-center justify-between">
          <button type="button" disabled={pending} onClick={onDuplicate} className="h-11 rounded-full border border-neutral-700 px-4 text-sm disabled:opacity-50">
            Duplicate
          </button>
          <button
            type="button"
            disabled={pending}
            className={`${btnDanger} h-11 px-3`}
            onClick={() => {
              if (!confirm("Delete this session?")) return;
              start(async () => {
                try {
                  await deletePlan(plan.id);
                  onClose();
                } catch {
                  setError("Couldn't delete the session. Try again.");
                }
              });
            }}
          >
            Delete
          </button>
        </div>
      )}
    </Sheet>
  );
}

function Stepper({ label, value, onChange, max, inputMode }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  inputMode: "decimal" | "numeric";
}) {
  const btn = "h-12 w-14 shrink-0 rounded-lg bg-neutral-800 text-xl";
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1 text-xs text-neutral-400">{label}</p>
      <div className="flex gap-2">
        <button type="button" className={btn} aria-label="One less" onClick={() => onChange(stepValue(value, -1, max))}>−</button>
        <input
          aria-label={label}
          inputMode={inputMode}
          value={value}
          placeholder="–"
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} text-center text-lg font-semibold tabular-nums`}
        />
        <button type="button" className={btn} aria-label="One more" onClick={() => onChange(stepValue(value, 1, max))}>+</button>
      </div>
    </div>
  );
}
