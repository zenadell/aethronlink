"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canBeFeatured } from "@/lib/featured";
import { profileReadiness } from "@/lib/google-fast";

/** "Get featured on knotfy.com": queue a request for the founder to approve. */
export async function requestFeatured(): Promise<{ ok?: string; error?: string; go?: string }> {
  const user = await requireUser();
  if (!canBeFeatured(user)) return { error: "Featuring is part of Pro and Business." };
  const link = await db.link.findFirst({ where: { userId: user.id, status: "active" }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!link) return { error: "Create your page first." };
  const open = await db.featuredRequest.findFirst({ where: { userId: user.id, status: { in: ["waiting", "pending", "live"] } } });
  if (open && open.status !== "waiting") return { ok: open.status === "live" ? "You're featured right now." : "Your request is with the Knotfy team." };
  const missing = (await profileReadiness(link.id)).filter((r) => !r.done);
  if (missing.length) {
    // Remember the request; it is sent by itself the moment the page is complete.
    if (!open) await db.featuredRequest.create({ data: { userId: user.id, linkId: link.id, status: "waiting" } });
    revalidatePath("/dashboard", "layout");
    return { ok: "Let's finish your page first. We'll send your request by itself when it's done.", go: missing[0].href };
  }
  if (open?.status === "waiting") {
    await db.featuredRequest.update({ where: { id: open.id }, data: { status: "pending", createdAt: new Date() } });
    revalidatePath("/dashboard/promote");
    return { ok: "Request sent. We'll tell you when you're live on knotfy.com." };
  }
  await db.featuredRequest.create({ data: { userId: user.id, linkId: link.id } });
  revalidatePath("/dashboard/promote");
  return { ok: "Request sent. We'll tell you when you're live on knotfy.com." };
}
