"use client";

import { useState } from "react";
import type { PickerData } from "./day-picker";
import { SessionSheet, type TemplateOption } from "./session-sheet";

export function AddSession({ day, templates, picker }: { day: string; templates: TemplateOption[]; picker: PickerData }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-11 rounded-lg border border-dashed border-neutral-700 text-sm text-neutral-300"
      >
        + Add session
      </button>
      {open && <SessionSheet day={day} templates={templates} picker={picker} onClose={() => setOpen(false)} />}
    </>
  );
}
