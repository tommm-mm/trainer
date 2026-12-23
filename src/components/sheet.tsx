"use client";

import { useEffect, useRef } from "react";

/**
 * Bottom sheet on the native <dialog>: it traps focus, closes on Escape / the
 * Android back gesture and on a tap outside. Mount it to open it.
 */
export function Sheet({ title, sub, onClose, children }: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="mx-auto mb-0 mt-auto max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border-t border-neutral-800 bg-neutral-900 text-neutral-100 backdrop:bg-black/70"
    >
      <div className="flex flex-col gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {sub && <p className="text-sm text-neutral-400">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400">
            ✕
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
