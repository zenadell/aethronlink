"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";

export type AuthState = { error?: string; email?: string; name?: string } | undefined;

const SignupSchema = z.object({
  name: z.string().trim().min(2, "Tell us your name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
});

export async function signup(_: AuthState, fd: FormData): Promise<AuthState> {
  const raw = Object.fromEntries(fd) as Record<string, string>;
  const parsed = SignupSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message, email: raw.email, name: raw.name };
  const { name, email, password } = parsed.data;
  if (await db.user.findUnique({ where: { email } })) return { error: "An account with that email exists. Sign in instead.", email, name };
  const user = await db.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 11) } });
  await createSession(user.id);
  const claim = String(fd.get("claim") ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  redirect(`/dashboard/links/new?welcome=1${claim ? `&slug=${claim}` : ""}`);
}

export async function login(_: AuthState, fd: FormData): Promise<AuthState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return { error: "Email or password is incorrect", email };
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
