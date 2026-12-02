"use client";
import { useFormStatus } from "react-dom";

/** A form's submit button that shows it's working and can't be pressed twice while it runs. */
export function SubmitButton({ className, children, pendingText = "Working…" }: { className?: string; children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} aria-busy={pending} className={`${className ?? ""} disabled:cursor-wait disabled:opacity-60`}>
      {pending ? <span className="inline-flex items-center gap-2"><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />{pendingText}</span> : children}
    </button>
  );
}
