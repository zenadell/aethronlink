"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { featureFor } from "@/lib/features";
import { normalizePhone } from "@/lib/phone";
import { phoneKey, VOICE_IDS } from "@/lib/calls";

type Res = { ok?: string; error?: string };

async function me() {
  const user = await requireUser();
  if (!(await featureFor("callAgent", user))) throw new Error("Not available yet.");
  return user;
}

/** Their business number (the one that forwards to Knotfy). One number can only belong to one account. */
export async function saveNumber(_: Res, fd: FormData): Promise<Res> {
  const user = await me();
  const raw = String(fd.get("phone") ?? "").trim();
  const phone = normalizePhone(raw, "NG");
  if (!phone) return { error: "That number doesn't look right. Type it the way you'd dial it, like 0803 123 4567." };
  const key = phoneKey(phone);
  const taken = await db.callAgent.findFirst({ where: { phoneKey: key, NOT: { userId: user.id } }, select: { id: true } });
  if (taken) return { error: "This number is already set up on another Knotfy account." };
  await db.callAgent.upsert({ where: { userId: user.id }, update: { phone, phoneKey: key }, create: { userId: user.id, phone, phoneKey: key } });
  revalidatePath("/dashboard/calls");
  return { ok: "Saved." };
}

/** What the assistant should know beyond their page, how it greets, and its voice. */
export async function saveTeach(_: Res, fd: FormData): Promise<Res> {
  const user = await me();
  const notes = String(fd.get("notes") ?? "").trim().slice(0, 2000);
  const greeting = String(fd.get("greeting") ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
  const voice = String(fd.get("voice") ?? "Kore");
  if (!VOICE_IDS.includes(voice)) return { error: "Pick a voice." };
  await db.callAgent.upsert({ where: { userId: user.id }, update: { notes, greeting, voice }, create: { userId: user.id, notes, greeting, voice } });
  revalidatePath("/dashboard/calls");
  return { ok: "Saved. Your assistant knows it now." };
}

export async function setOn(on: boolean): Promise<Res> {
  const user = await me();
  const a = await db.callAgent.findUnique({ where: { userId: user.id }, select: { phone: true } });
  if (on && !a?.phone) return { error: "Add your business number first (step 1)." };
  await db.callAgent.update({ where: { userId: user.id }, data: { enabled: on } });
  revalidatePath("/dashboard/calls");
  return { ok: on ? "Your assistant is on." : "Your assistant is off." };
}

export async function markDone(id: string) {
  const user = await me();
  await db.callLog.updateMany({ where: { id, userId: user.id }, data: { status: "done" } });
  revalidatePath("/dashboard/calls");
}
