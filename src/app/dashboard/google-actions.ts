"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { googleListed } from "@/lib/plans";

/** "Get on Google faster": queue the seller's page for the Knotfy team to send to Google by hand. */
export async function askGoogleFaster(): Promise<{ ok?: boolean; error?: string }> {
  const user = await requireUser();
  if (!googleListed(user)) return { error: "Google listing comes with Pro and Business." };
  const link = await db.link.findFirst({ where: { userId: user.id, status: "active" }, orderBy: { createdAt: "asc" }, select: { id: true, slug: true } });
  if (!link) return { error: "Create your page first." };
  const open = await db.indexRequest.findFirst({ where: { linkId: link.id, status: "pending" } });
  if (!open) {
    const app = (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");
    await db.indexRequest.create({ data: { userId: user.id, linkId: link.id, url: `${app}/p/${link.slug}` } });
  }
  revalidatePath("/dashboard");
  return { ok: true };
}
