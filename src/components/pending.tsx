"use client";

import { useLinkStatus } from "next/link";
import { useFormStatus } from "react-dom";

/** Submit button for server-action forms: dims and can't be tapped twice while it saves. */
export function SubmitButton({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} aria-busy={pending} className={`${className} disabled:animate-pulse disabled:opacity-60`}>
      {children}
    </button>
  );
}

/** Inside a <Link>: its content pulses until the page arrives. */
export function LinkPulse({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useLinkStatus();
  return <span className={`${className} ${pending ? "animate-pulse text-emerald-400" : ""}`}>{children}</span>;
}
