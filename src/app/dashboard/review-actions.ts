"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** The seller thinks a review is fake, abusive or posted by mistake: the Knotfy team checks it (it stays up meanwhile). */
export async function reportBuyerReview(fd: FormData) {
  const user = await requireUser();
  const id = String(fd.get("id"));
  const r = await db.buyerReview.findUnique({ where: { id } });
  if (!r) return;
  const link = await db.link.findFirst({ where: { id: r.linkId, userId: user.id }, select: { slug: true } });
  if (!link || r.status !== "live") return;
  await db.buyerReview.update({ where: { id }, data: { status: "reported", reason: fd.get("reason") === "mistake" ? "mistake" : "fake" } });
  revalidatePath("/dashboard/profile");
}
