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
  const d = parseDesign(JSON.stringify(design));
  if (tier === "none") {
    // Given liquid light by Knotfy: they can save just those settings; the rest stays as saved.
    const g = await db.user.findUnique({ where: { id: user.id }, select: { liquidGrant: true } });
    if (!g?.liquidGrant) return { ok: false, error: "Page design is part of Pro. Upgrade to make your page your own.", upgrade: true };
    const cur = await db.link.findUnique({ where: { id: link.id }, select: { design: true } });
    const keep = parseDesign(cur?.design);
    const next = { ...keep, liquidOn: d.liquidOn, liquidColor: d.liquidColor, liquidSpeed: d.liquidSpeed, liquidStrength: d.liquidStrength, liquidSoft: d.liquidSoft, liquidFlow: d.liquidFlow };
    await db.link.update({ where: { id: link.id }, data: { design: JSON.stringify(next) } });
    revalidatePath(`/p/${link.slug}`);
    revalidatePath("/dashboard/profile");
    return { ok: true };
  }
  const clean = tier === "business" ? d : { ...d, hideBranding: false, gradientBg: false };
  await db.link.update({ where: { id: link.id }, data: { design: JSON.stringify(clean) } });
  revalidatePath(`/p/${link.slug}`);
  revalidatePath("/dashboard/profile");
  return { ok: true };
}
