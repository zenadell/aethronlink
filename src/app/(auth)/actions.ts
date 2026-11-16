"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, requireUser } from "@/lib/auth";
import { pwFingerprint, readToken } from "@/lib/tokens";
import { sentRecently } from "@/lib/mail";
import { signupAttribution } from "@/lib/attribution";
import { sendPasswordChanged, sendPasswordReset, sendVerifyEmail, sendWelcome } from "@/lib/mail/messages";

export type AuthState = { error?: string; ok?: string; email?: string; name?: string } | undefined;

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
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: existing.googleId && !existing.passwordHash ? "This email signs in with Google. Use “Continue with Google”." : "An account with that email exists. Sign in instead.", email, name };
  const user = await db.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 11), ...(await signupAttribution()) } });
  await createSession(user.id);
  await Promise.all([sendVerifyEmail(user), sendWelcome(user)]).catch(() => {});
  const claim = String(fd.get("claim") ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
  redirect(`/dashboard/links/new?welcome=1${claim ? `&slug=${claim}` : ""}`);
}

export async function login(_: AuthState, fd: FormData): Promise<AuthState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const user = await db.user.findUnique({ where: { email } });
  if (user && !user.passwordHash) return { error: "This account uses Google. Tap “Continue with Google”, or reset your password to add one.", email };
  if (!user || !(await bcrypt.compare(password, user.passwordHash!))) return { error: "Email or password is incorrect", email };
  if (user.suspendedAt) return { error: "This account is suspended. Reply to any AethronLink email to talk to us.", email };
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

/** Always answers the same way, so it can't be used to find out who has an account. */
export async function forgotPassword(_: AuthState, fd: FormData): Promise<AuthState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) return { error: "Enter the email you signed up with", email };
  const user = await db.user.findUnique({ where: { email } });
  if (user && !(await sentRecently(user.id, "password_reset", 60))) await sendPasswordReset(user).catch(() => {});
  return { ok: `If ${email} has an account, a reset link is on its way. Check your inbox (and spam).`, email };
}

export async function resetPassword(_: AuthState, fd: FormData): Promise<AuthState> {
  const t = await readToken("reset", String(fd.get("t") ?? ""));
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters" };
  if (!t) return { error: "This reset link has expired. Request a new one." };
  const user = await db.user.findUnique({ where: { id: t.sub } });
  if (!user || pwFingerprint(user.passwordHash) !== t.fp) return { error: "This reset link was already used. Request a new one." };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 11), emailVerifiedAt: user.emailVerifiedAt ?? new Date() } });
  await sendPasswordChanged(user).catch(() => {});
  await createSession(user.id);
  redirect("/dashboard?reset=1");
}

export async function resendVerification(): Promise<AuthState> {
  const user = await requireUser();
  if (user.emailVerifiedAt) return { ok: "Your email is already confirmed." };
  if (await sentRecently(user.id, "verify_email", 60)) return { error: "We just sent one. Give it a minute, and check spam." };
  await sendVerifyEmail(user);
  return { ok: `Sent to ${user.email}.` };
}
