"use client";

import { useActionState } from "react";
import { btnPrimary, inputCls } from "@/components/ui";
import { createTemplate } from "./actions";

export function NewTemplateForm() {
  const [state, action, pending] = useActionState(createTemplate, { error: null });
  return (
    <form action={action} className="flex gap-2">
      <input name="name" placeholder="e.g. Full body D" className={inputCls} required />
      <button disabled={pending} className={`${btnPrimary} shrink-0`}>
        {pending ? "…" : "Create"}
      </button>
      {state.error && <p className="text-xs text-red-400">{state.error}</p>}
    </form>
  );
}

/** A server-action form that asks before submitting. */
export function ConfirmForm({
  action,
  message,
  children,
  className,
}: {
  action: () => Promise<void>;
  message: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <form
      action={action}
      className={className}
      onSubmit={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </form>
  );
}
