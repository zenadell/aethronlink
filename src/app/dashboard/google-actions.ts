"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { googleFastEligible, profileReadiness } from "@/lib/google-fast";
import { wantGoogle } from "@/lib/journey";

/** "Get on Google faster": queue the seller's page for the Knotfy team to send to Google by hand. */
export async function askGoogleFaster(): Promise<{ ok?: boolean; error?: string }> {
  const user = await requireUser();
  if (!(await googleFastEligible(user))) return { error: "Google is busy right now. Your page will still show up there by itself within a week or two." };
  const link = await db.link.findFirst({ where: { userId: user.id, status: "active" }, orderBy: { createdAt: "asc" }, select: { id: true, slug: true } });
  if (!link) return { error: "Create your page first." };
  const missing = (await profileReadiness(link.id)).filter((r) => !r.done);
  if (missing.length) return { error: `Finish your page first: ${missing.map((m) => m.label.toLowerCase()).join(", ")}.` };
  const open = await db.indexRequest.findFirst({ where: { linkId: link.id, status: { in: ["pending", "waiting"] } } });
  if (open?.status === "waiting") await db.indexRequest.update({ where: { id: open.id }, data: { status: "pending", createdAt: new Date() } });
  if (!open) {
    const app = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
    await db.indexRequest.create({ data: { userId: user.id, linkId: link.id, url: `${app}/p/${link.slug}` } });
  }
  revalidatePath("/dashboard");
  return { ok: true };
}

/** "Finish my page": remember they want Google, and send them to the first thing to fix. */
export async function startGoogleJourney(): Promise<string> {
  const user = await requireUser();
  const href = await wantGoogle(user.id);
  revalidatePath("/dashboard", "layout");
  return href ?? "/dashboard/profile";
}
