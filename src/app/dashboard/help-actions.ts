"use server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const KINDS = new Set(["idle", "wander", "errors", "rage", "search", "newuser", "asked"]);
const OUTCOMES = new Set(["shown", "tour", "asked", "went", "dismissed", "muted"]);

/** Smart helper: record a stuck moment and what happened next (for Admin → Where sellers get stuck). */
export async function logStuck(kind: string, path: string, outcome: string, detail = "") {
  const user = await requireUser();
  if (!KINDS.has(kind) || !OUTCOMES.has(outcome)) return;
  const since = new Date(Date.now() - 864e5);
  if ((await db.stuckEvent.count({ where: { userId: user.id, createdAt: { gte: since } } })) >= 80) return; // plenty for a day
  await db.stuckEvent.create({ data: { userId: user.id, kind, path: path.slice(0, 120), outcome, detail: detail.slice(0, 120) } }).catch(() => null);
}
