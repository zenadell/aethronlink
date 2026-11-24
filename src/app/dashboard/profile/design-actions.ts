"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pageTier, parseDesign, type PageDesign } from "@/lib/page-design";

/** Saves the seller's page design. Pro: everything but the Business extras; Starter can't save (the page stays default). */
export async function savePageDesign(linkId: string, design: PageDesign): Promise<{ ok: true } | { ok: false; error: string; upgrade?: boolean }> {
  const user = await requireUser();
  const link = await db.link.findFirst({ where: { id: String(linkId), userId: user.id }, select: { id: true, slug: true } });
  if (!link) return { ok: false, error: "Link not found." };
  const tier = pageTier(user);
  if (tier === "none") return { ok: false, error: "Page design is part of Pro. Upgrade to make your page your own.", upgrade: true };
  const d = parseDesign(JSON.stringify(design));
  const clean = tier === "business" ? d : { ...d, hideBranding: false, gradientBg: false };
  await db.link.update({ where: { id: link.id }, data: { design: JSON.stringify(clean) } });
  revalidatePath(`/p/${link.slug}`);
  revalidatePath("/dashboard/profile");
  return { ok: true };
}
