"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canBeFeatured } from "@/lib/featured";
import { profileReadiness } from "@/lib/google-fast";

/** "Get featured on knotfy.com": queue a request for the founder to approve. */
export async function requestFeatured(): Promise<{ ok?: string; error?: string }> {
  const user = await requireUser();
  if (!canBeFeatured(user)) return { error: "Featuring is part of Pro and Business." };
  const link = await db.link.findFirst({ where: { userId: user.id, status: "active" }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!link) return { error: "Create your page first." };
  const missing = (await profileReadiness(link.id)).filter((r) => !r.done);
  if (missing.length) return { error: `Featured pages must be complete. Still to do: ${missing.map((m) => m.label.toLowerCase()).join(", ")}.` };
  const open = await db.featuredRequest.findFirst({ where: { userId: user.id, status: { in: ["pending", "live"] } } });
  if (open) return { ok: open.status === "live" ? "You're featured right now." : "Your request is with the Knotfy team." };
  await db.featuredRequest.create({ data: { userId: user.id, linkId: link.id } });
  revalidatePath("/dashboard/promote");
  return { ok: "Request sent. We'll tell you when you're live on knotfy.com." };
}
