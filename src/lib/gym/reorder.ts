// Order of the exercises in a template. Pure.

/**
 * Moves the visible item at `from` to `to`. Ids in `hidden` (waiting for
 * "Undo") keep their own place in the list, so undoing brings them back there.
 */
export function reorder(ids: string[], hidden: ReadonlySet<string>, from: number, to: number): string[] {
  const visible = ids.filter((id) => !hidden.has(id));
  const [moved] = visible.splice(from, 1);
  if (moved === undefined) return ids;
  visible.splice(Math.max(0, Math.min(to, visible.length)), 0, moved);
  let k = 0;
  return ids.map((id) => (hidden.has(id) ? id : visible[k++]));
}

/** Where a dragged row lands: the number of other rows whose middle is above its own. */
export function dropIndex(rows: { top: number; height: number }[], from: number, dy: number): number {
  const mid = rows[from].top + rows[from].height / 2 + dy;
  return rows.filter((r, i) => i !== from && r.top + r.height / 2 < mid).length;
}

/** "4 × 6–8 · RIR 2 · rest 120 s" */
export function targetLine(v: { sets: number; rep_min: number | null; rep_max: number | null; target_rir: number | null; rest_seconds: number | null; measure: string }): string {
  const reps = v.measure !== "reps" ? "timed" : v.rep_min == null ? null : v.rep_min === v.rep_max ? String(v.rep_min) : `${v.rep_min}–${v.rep_max}`;
  return [
    reps ? `${v.sets} × ${reps}` : `${v.sets} set${v.sets === 1 ? "" : "s"}`,
    v.target_rir != null ? `RIR ${v.target_rir}` : null,
    v.rest_seconds != null ? `rest ${v.rest_seconds} s` : null,
  ].filter(Boolean).join(" · ");
}
