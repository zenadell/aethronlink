"use client";
import { useActionState } from "react";
import Link from "next/link";
import { Button, Input, Label } from "./ui";
import type { AuthState } from "@/app/(auth)/actions";

export function AuthForm({ mode, action, claim }: { mode: "login" | "signup"; action: (s: AuthState, f: FormData) => Promise<AuthState>; claim?: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const signup = mode === "signup";
  return (
    <form action={formAction} className="space-y-4">
      {claim && <input type="hidden" name="claim" value={claim} />}
      {signup && (
        <div><Label htmlFor="name">Your name</Label><Input id="name" name="name" autoComplete="name" defaultValue={state?.name} required /></div>
      )}
      <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.email} required /></div>
      <div>
        <Label htmlFor="password" hint={signup ? "8+ characters" : undefined}>Password</Label>
        <Input id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={signup ? 8 : undefined} />
      </div>
      {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
      <Button type="submit" variant="signal" size="lg" className="w-full" disabled={pending}>
        {pending ? "One moment…" : signup ? "Create account" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-muted">
        {signup ? <>Already have an account? <Link className="font-medium text-ink underline-offset-4 hover:underline" href="/login">Sign in</Link></>
          : <>New here? <Link className="font-medium text-ink underline-offset-4 hover:underline" href="/signup">Create a free account</Link></>}
      </p>
    </form>
  );
}
