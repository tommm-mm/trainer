"use client";

import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { btnDanger, btnSmall, inputCls, labelCls } from "@/components/ui";
import { DeleteButton, useUndo } from "@/components/undo";
import { GYM_FOCUSES } from "@/lib/gym/templates";
import { dropIndex, reorder, targetLine } from "@/lib/gym/reorder";
import { stepValue } from "@/lib/plan-edit";
import type { ExerciseInfo } from "@/lib/gym/workout";
import { ExercisePicker } from "../exercise-picker";
import { addItem, removeItem, renameTemplate, reorderItems, setTemplateFocus, updateItem } from "./actions";

export type ItemValues = {
  id: string;
  name: string;
  sets: number;
  rep_min: number | null;
  rep_max: number | null;
  target_rir: number | null;
  rest_seconds: number | null;
  block: string;
  measure: string;
};

const SAVE_AFTER_MS = 700;
const FAILED = "Couldn't save. Check your connection and try again.";

/** Name and block tags: both save by themselves. */
export function TemplateHeader({ id, name, focus }: { id: string; name: string; focus: string[] | null }) {
  const [value, setValue] = useState(name);
  const [saved, setSaved] = useState(name);
  const [tags, setTags] = useState<string[]>(focus ?? []);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [, start] = useTransition();

  const run = (action: () => Promise<{ error: string | null }>, onOk?: () => void, onFail?: () => void) => {
    setNote({ text: "Saving…" });
    start(async () => {
      const res = await action().catch(() => ({ error: FAILED }));
      setNote(res.error ? { text: res.error, bad: true } : { text: "Saved ✓" });
      (res.error ? onFail : onOk)?.();
    });
  };
  const saveName = () => {
    const next = value.trim();
    if (!next) return setValue(saved);
    if (next === saved) return;
    const form = new FormData();
    form.set("name", next);
    run(() => renameTemplate(id, { error: null }, form), () => setSaved(next));
  };
  const toggle = (f: string) => {
    const before = tags;
    const next = tags.includes(f) ? tags.filter((t) => t !== f) : [...tags, f];
    setTags(next);
    const form = new FormData();
    next.forEach((t) => form.set(t, "on"));
    run(() => setTemplateFocus(id, { error: null }, form), undefined, () => setTags(before));
  };

  return (
    <div className="mb-4 mt-2 flex flex-col gap-3">
      <input
        aria-label="Workout name"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={saveName}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className={`${inputCls} text-lg font-semibold`}
      />
      <div>
        <p className="mb-1.5 text-xs text-neutral-400">
          Use in blocks focused on {tags.length ? "" : "(none picked = every block)"}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {GYM_FOCUSES.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={tags.includes(f)}
              onClick={() => toggle(f)}
              className={`h-10 rounded-full px-3.5 text-sm ${tags.includes(f) ? "bg-emerald-500 font-semibold text-neutral-950" : "bg-neutral-800 text-neutral-200"}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className={`min-h-4 text-xs ${note?.bad ? "text-red-400" : "text-neutral-400"}`}>{note?.text}</p>
    </div>
  );
}

/** The exercises: hold ⠿ and drag to reorder, tap to change; everything saves by itself. */
export function TemplateItems({ templateId, items, library }: { templateId: string; items: ItemValues[]; library: ExerciseInfo[] }) {
  const { hidden, showError } = useUndo();
  const [order, setOrder] = useOptimistic(items.map((i) => i.id));
  // What you just typed, until the saved values come back from the server.
  const [drafts, setDrafts] = useState<Record<string, ItemValues>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pending, start] = useTransition();
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number; height: number } | null>(null);
  const list = useRef<HTMLOListElement>(null);

  const byId = new Map(items.map((i) => [i.id, drafts[i.id] ?? i]));
  const visible = order.filter((id) => byId.has(id) && !hidden.has(id));

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= visible.length) return;
    const next = reorder(order, hidden, from, to);
    start(async () => {
      setOrder(next);
      const res = await reorderItems(templateId, next).catch(() => ({ error: FAILED }));
      if (res.error) showError(res.error);
    });
  };

  const startDrag = (e: React.PointerEvent, from: number) => {
    if (e.button !== 0 || pending) return;
    e.preventDefault();
    setOpenId(null);
    const y0 = e.pageY;
    // Measured once the open row has closed.
    let rows: { top: number; height: number }[] = [];
    let last = { from, to: from, dy: 0, height: 0 };
    requestAnimationFrame(() => {
      rows = [...(list.current?.children ?? [])].map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top + window.scrollY, height: r.height };
      });
      if (rows[from]) last = { ...last, height: rows[from].height };
    });
    const onMove = (ev: PointerEvent) => {
      if (!rows[from]) return;
      if (ev.clientY > window.innerHeight - 110) window.scrollBy(0, 10);
      else if (ev.clientY < 70) window.scrollBy(0, -10);
      const dy = ev.clientY + window.scrollY - y0;
      last = { ...last, dy, to: dropIndex(rows, from, dy) };
      setDrag(last);
    };
    const end = (drop: boolean) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      setDrag(null);
      if (drop) move(from, last.to);
    };
    const onUp = () => end(true);
    const onCancel = () => end(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const shift = (i: number): string | undefined => {
    if (!drag) return undefined;
    if (i === drag.from) return `translateY(${drag.dy}px)`;
    const gap = drag.height + 8;
    if (i > drag.from && i <= drag.to) return `translateY(${-gap}px)`;
    if (i < drag.from && i >= drag.to) return `translateY(${gap}px)`;
    return undefined;
  };

  const saved = useCallback((id: string) => {
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== id)));
  }, []);

  return (
    <>
      {visible.length === 0 && <p className="mb-3 text-sm text-neutral-400">No exercises yet. Add the first one below.</p>}
      <ol ref={list} className="flex flex-col gap-2">
        {visible.map((id, i) => {
          const v = byId.get(id)!;
          const open = openId === id;
          const firstFinisher = v.block === "finisher" && (i === 0 || byId.get(visible[i - 1])!.block !== "finisher");
          return (
            <li
              key={id}
              style={{ transform: shift(i) }}
              className={`rounded-2xl bg-neutral-900 ${drag?.from === i ? "relative z-10 shadow-lg shadow-black/60 ring-1 ring-emerald-500" : drag ? "transition-transform" : ""}`}
            >
              <div className="flex items-center">
                <button
                  type="button"
                  aria-label={`Drag ${v.name}`}
                  onPointerDown={(e) => startDrag(e, i)}
                  onContextMenu={(e) => e.preventDefault()}
                  className="flex h-16 w-12 shrink-0 cursor-grab touch-none select-none items-center justify-center text-xl text-neutral-500"
                >
                  ⠿
                </button>
                <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : id)} className="flex min-w-0 flex-1 items-center justify-between gap-2 py-3 pr-4 text-left">
                  <span className="min-w-0">
                    {firstFinisher && <span className="block text-[11px] uppercase tracking-wide text-amber-300/80">Finisher · circuit</span>}
                    <span className="block truncate font-medium">{v.name}</span>
                    <span className="block text-sm tabular-nums text-neutral-400">{targetLine(v)}</span>
                  </span>
                  <span className="shrink-0 text-xs text-emerald-400">{open ? "Close" : "Edit"}</span>
                </button>
              </div>
              {open && (
                <div className="flex flex-col gap-3 px-4 pb-4">
                  <ItemEditor
                    templateId={templateId}
                    item={v}
                    onChange={(next) => setDrafts((d) => ({ ...d, [id]: next }))}
                    onSaved={saved}
                    onFailed={showError}
                  />
                  <div className="flex items-center gap-2">
                    <button type="button" disabled={i === 0 || pending} className={`${btnSmall} h-10 px-4`} onClick={() => move(i, i - 1)} aria-label="Move up">↑</button>
                    <button type="button" disabled={i === visible.length - 1 || pending} className={`${btnSmall} h-10 px-4`} onClick={() => move(i, i + 1)} aria-label="Move down">↓</button>
                    <DeleteButton id={id} label={v.name} action={removeItem.bind(null, id, templateId)} className={`${btnDanger} ml-auto h-10 px-3`}>
                      Remove
                    </DeleteButton>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        disabled={pending}
        onClick={() => setAdding(true)}
        className="mt-3 h-12 w-full rounded-xl border border-dashed border-neutral-600 text-sm text-neutral-200 disabled:opacity-50"
      >
        + Add exercise
      </button>
      {adding && (
        <ExercisePicker
          library={library}
          title="Add exercise"
          allowBlock
          onClose={() => setAdding(false)}
          onPick={(exercise, { block, isNew }) => {
            setAdding(false);
            start(async () => {
              const res = await addItem(templateId, exercise.id, block, isNew ? exercise : null).catch(() => ({ error: FAILED }));
              if (res.error) showError(res.error);
            });
          }}
        />
      )}
    </>
  );
}

type Field = "sets" | "rep_min" | "rep_max" | "target_rir" | "rest_seconds";
const str = (n: number | null) => (n === null ? "" : String(n));

function ItemEditor({ templateId, item, onChange, onSaved, onFailed }: {
  templateId: string;
  item: ItemValues;
  onChange: (next: ItemValues) => void;
  onSaved: (id: string) => void;
  onFailed: (message: string) => void;
}) {
  const [f, setF] = useState<Record<Field, string>>({
    sets: str(item.sets),
    rep_min: str(item.rep_min),
    rep_max: str(item.rep_max),
    target_rir: str(item.target_rir),
    rest_seconds: str(item.rest_seconds),
  });
  const [block, setBlock] = useState(item.block);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const waiting = useRef<{ form: FormData; timer: ReturnType<typeof setTimeout> } | null>(null);
  const mounted = useRef(true);
  const [, start] = useTransition();
  const id = item.id;

  const flush = useCallback(() => {
    const w = waiting.current;
    if (!w) return;
    clearTimeout(w.timer);
    waiting.current = null;
    start(async () => {
      const res = await updateItem({ error: null }, w.form).catch(() => ({ error: FAILED }));
      if (res.error) {
        if (mounted.current) setNote({ text: res.error, bad: true });
        else {
          // The row is closed: say it out loud and go back to the saved values.
          onFailed(res.error);
          onSaved(id);
        }
      } else if (!waiting.current) {
        setNote({ text: "Saved ✓" });
        start(() => onSaved(id));
      }
    });
  }, [id, onFailed, onSaved]);

  // Closing the row or leaving the app saves what's still waiting.
  useEffect(() => {
    mounted.current = true;
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [flush]);

  const change = (nextF: Record<Field, string>, nextBlock: string) => {
    setF(nextF);
    setBlock(nextBlock);
    const n = (k: Field) => (nextF[k].trim() === "" || !Number.isFinite(Number(nextF[k])) ? null : Number(nextF[k]));
    onChange({ ...item, sets: n("sets") ?? item.sets, rep_min: n("rep_min"), rep_max: n("rep_max"), target_rir: n("target_rir"), rest_seconds: n("rest_seconds"), block: nextBlock });
    const form = new FormData();
    form.set("id", id);
    form.set("template_id", templateId);
    form.set("block", nextBlock);
    for (const [k, v] of Object.entries(nextF)) form.set(k, v);
    if (waiting.current) clearTimeout(waiting.current.timer);
    waiting.current = { form, timer: setTimeout(flush, SAVE_AFTER_MS) };
    setNote({ text: "Saving…" });
  };
  const set = (k: Field, v: string) => change({ ...f, [k]: v }, block);

  const fields: [Field, string, number, number][] = [
    ["sets", "Sets", 1, 10],
    ...(item.measure === "reps" ? ([["rep_min", "Reps from", 1, 100], ["rep_max", "Reps to", 1, 100], ["target_rir", "RIR", 1, 5]] as [Field, string, number, number][]) : []),
    ["rest_seconds", "Rest (s), blank = auto", 15, 600],
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {fields.map(([k, label, by, max]) => (
          <div key={k} role="group" aria-label={label} className={`${labelCls} ${k === "rest_seconds" ? "col-span-2" : ""}`}>
            {label}
            <div className="flex gap-1">
              <button type="button" aria-label={`${label}: less`} className="h-11 w-11 shrink-0 rounded-lg bg-neutral-800 text-lg text-neutral-100" onClick={() => set(k, stepValue(f[k], -by, max))}>−</button>
              <input aria-label={label} inputMode="numeric" value={f[k]} placeholder="–" onChange={(e) => set(k, e.target.value)} className={`${inputCls} min-w-0 px-1 text-center tabular-nums text-neutral-100`} />
              <button type="button" aria-label={`${label}: more`} className="h-11 w-11 shrink-0 rounded-lg bg-neutral-800 text-lg text-neutral-100" onClick={() => set(k, stepValue(f[k], by, max))}>+</button>
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(["main", "finisher"] as const).map((b) => (
          <button key={b} type="button" aria-pressed={block === b} onClick={() => change(f, b)} className={`h-10 rounded-full text-sm ${block === b ? "bg-neutral-100 font-semibold text-neutral-950" : "bg-neutral-800 text-neutral-300"}`}>
            {b === "main" ? "Main work" : "Finisher"}
          </button>
        ))}
      </div>
      <p aria-live="polite" className={`min-h-4 text-xs ${note?.bad ? "text-red-400" : "text-neutral-400"}`}>{note?.text ?? "Changes save by themselves."}</p>
    </div>
  );
}
