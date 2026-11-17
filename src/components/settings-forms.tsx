"use client";
import { useActionState } from "react";
import { updateProfile, type FormState } from "@/app/dashboard/actions";
import { resendVerification, type AuthState } from "@/app/(auth)/actions";
import { Button, Input, Label } from "./ui";

export function ProfileForm({ name, businessName }: { name: string; businessName: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(updateProfile, undefined);
  return (
    <form action={action} className="grid-cols-1 mt-4 grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="st-n">Your name</Label><Input id="st-n" name="name" defaultValue={name} required /></div>
      <div><Label htmlFor="st-b">Business name</Label><Input id="st-b" name="businessName" defaultValue={businessName} /></div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
        {s?.ok && <span className="text-[13px] text-brand">{s.ok}</span>}
        {s?.error && <span className="text-[13px] text-danger">{s.error}</span>}
      </div>
    </form>
  );
}

export function ResendVerify({ compact = false }: { compact?: boolean }) {
  const [s, action, pending] = useActionState<AuthState, FormData>(async () => resendVerification(), undefined);
  return (
    <form action={action} className="flex items-center gap-2">
      {s?.ok && <span className="text-[12.5px] text-brand">{s.ok}</span>}
      {s?.error && <span className="text-[12.5px] text-warn">{s.error}</span>}
      {!s?.ok && <button disabled={pending} className={compact ? "font-semibold underline underline-offset-2" : "rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)]"}>{pending ? "Sending…" : "Resend confirmation"}</button>}
    </form>
  );
}
