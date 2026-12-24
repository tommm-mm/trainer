"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ActionState } from "@/lib/form";

/** How long "Undo" stays up before the delete really happens. */
export const UNDO_MS = 5000;

type Pending = { id: string; label: string; commit: () => Promise<void> };
type Ctx = { hidden: ReadonlySet<string>; remove: (p: Pending) => void; showError: (message: string) => void; /** For a change already saved: a toast whose Undo reverts it. */ offerUndo: (text: string, revert: () => Promise<ActionState>) => void };

const UndoContext = createContext<Ctx>({ hidden: new Set(), remove: () => {}, showError: () => {}, offerUndo: () => {} });
export const useUndo = () => useContext(UndoContext);

/**
 * Deletes with "Undo": the item disappears at once, the database is only
 * touched after UNDO_MS. So undoing loses nothing (a real delete would cut the
 * links to logged workouts). Leaving the app or deleting something else runs
 * the waiting delete right away. Lives in the root layout to survive navigation.
 */
export function UndoProvider({ children }: { children: React.ReactNode }) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [toast, setToast] = useState<{ text: string; undo: boolean; revert?: () => Promise<ActionState> } | null>(null);
  const waiting = useRef<{ item: Pending; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [, start] = useTransition();

  const unhide = useCallback((id: string) => {
    setHidden((h) => new Set([...h].filter((x) => x !== id)));
  }, []);

  const flush = useCallback(() => {
    const w = waiting.current;
    if (!w) return;
    clearTimeout(w.timer);
    waiting.current = null;
    setToast(null);
    start(async () => {
      try {
        await w.item.commit();
      } catch {
        setToast({ text: "Couldn't delete it. It's back in the list.", undo: false });
      }
      // In the same transition as the refreshed page, so it doesn't flash back.
      start(() => unhide(w.item.id));
    });
  }, [unhide]);

  const remove = useCallback(
    (item: Pending) => {
      flush();
      setHidden((h) => new Set(h).add(item.id));
      setToast({ text: `${item.label} deleted`, undo: true });
      waiting.current = { item, timer: setTimeout(flush, UNDO_MS) };
    },
    [flush],
  );

  const undo = () => {
    const revert = toast?.revert;
    if (revert) {
      setToast(null);
      start(async () => {
        const res = await revert().catch(() => ({ error: "Couldn't undo. Check your connection and try again." }));
        if (res.error) setToast({ text: res.error, undo: false });
      });
      return;
    }
    const w = waiting.current;
    if (!w) return;
    clearTimeout(w.timer);
    waiting.current = null;
    unhide(w.item.id);
    setToast(null);
  };

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flush]);

  const showError = useCallback((text: string) => {
    flush();
    setToast({ text, undo: false });
  }, [flush]);
  const offerUndo = useCallback((text: string, revert: () => Promise<ActionState>) => {
    flush();
    setToast({ text, undo: true, revert });
  }, [flush]);
  // A saved change can be undone for a while; then the toast just goes.
  useEffect(() => {
    if (!toast?.revert) return;
    const timer = setTimeout(() => setToast((t) => (t === toast ? null : t)), 2 * UNDO_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  const ctx = useMemo(() => ({ hidden, remove, showError, offerUndo }), [hidden, remove, showError, offerUndo]);

  return (
    <UndoContext.Provider value={ctx}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 px-4">
        {toast && (
          <div className="pointer-events-auto mx-auto flex max-w-sm items-center justify-between gap-3 rounded-full bg-neutral-100 py-1.5 pl-5 pr-1.5 text-sm text-neutral-950 shadow-lg shadow-black/50">
            <span className="min-w-0 truncate">{toast.text}</span>
            <button type="button" onClick={toast.undo ? undo : () => setToast(null)} className="h-10 shrink-0 rounded-full px-4 font-semibold text-emerald-700">
              {toast.undo ? "Undo" : "OK"}
            </button>
          </div>
        )}
      </div>
    </UndoContext.Provider>
  );
}

/** Hides its content while that item waits to be deleted. */
export function Undoable({ id, children }: { id: string; children: React.ReactNode }) {
  return useUndo().hidden.has(id) ? null : children;
}

export function DeleteButton({ id, label, action, className, children = "Delete" }: {
  id: string;
  label: string;
  action: () => Promise<void>;
  className: string;
  children?: React.ReactNode;
}) {
  const { remove } = useUndo();
  return (
    <button type="button" className={className} onClick={() => remove({ id, label, commit: action })}>
      {children}
    </button>
  );
}
