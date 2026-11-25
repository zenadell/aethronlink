"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { cleanHref } from "@/lib/promos";

const clip = (v: FormDataEntryValue | null, n: number) => String(v ?? "").trim().slice(0, n);

/** Knotfy's own poster for the offer, made by the same Signature renderer as the marketing posts. */
async function makePoster(o: { kicker: string; title: string; body: string; cta: string; accent: string }) {
  const { renderPost } = await import("@/lib/marketing/image");
  const sharp = (await import("sharp")).default;
  const res = await renderPost({ layout: "statement", copy: { kicker: o.kicker, headline: o.title, sub: o.body, cta: o.cta, points: [], stat: "" }, accent: o.accent as never });
  return sharp(Buffer.from(await res.arrayBuffer())).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
}

export async function savePromo(fd: FormData) {
  const admin = await requireAdmin();
  const id = clip(fd.get("id"), 40);
  const title = clip(fd.get("title"), 60), body = clip(fd.get("body"), 160), ctaLabel = clip(fd.get("ctaLabel"), 24) || "View offer";
  const href = cleanHref(clip(fd.get("ctaHref"), 300) || "/pricing");
  if (!title) return { ok: false as const, error: "Give the offer a title." };
  if (!href) return { ok: false as const, error: "The button link must be a Knotfy page (like /pricing) or a full https:// link." };
  const audience = ["site", "dashboard", "both"].includes(String(fd.get("audience"))) ? String(fd.get("audience")) : "both";
  const delaySec = Math.min(120, Math.max(1, Number(fd.get("delaySec")) || 4));
  const ends = clip(fd.get("endsAt"), 20);
  const endsAt = ends ? new Date(`${ends}T23:59:59`) : null;
  const mode = String(fd.get("imageMode"));
  let image: Buffer | null | undefined = undefined; // undefined = keep
  if (mode === "make") image = await makePoster({ kicker: clip(fd.get("kicker"), 24) || "KNOTFY OFFER", title, body, cta: ctaLabel, accent: clip(fd.get("accent"), 12) || "emerald" });
  else if (mode === "upload") {
    const data = String(fd.get("upload") ?? "");
    const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(data);
    if (!m) return { ok: false as const, error: "Choose an image to upload." };
    const sharp = (await import("sharp")).default;
    image = await sharp(Buffer.from(m[2], "base64")).rotate().resize({ width: 1080, height: 1350, fit: "cover" }).flatten({ background: "#ffffff" }).jpeg({ quality: 86 }).toBuffer();
  } else if (mode === "none") image = null;
  const data = { title, body, ctaLabel, ctaHref: href, audience, delaySec, endsAt, ...(image !== undefined ? { image: image ? new Uint8Array(image) : null } : {}) };
  const row = id ? await db.promo.update({ where: { id }, data }) : await db.promo.create({ data });
  await audit(admin.id, id ? "promo.edit" : "promo.create", row.id, title);
  revalidatePath("/admin/promos");
  return { ok: true as const, id: row.id };
}

/** Only one offer is live at a time per place: switching one on switches the others off. */
export async function setPromoLive(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), on = fd.get("on") === "1";
  if (on) await db.promo.updateMany({ where: { id: { not: id }, active: true }, data: { active: false } });
  await db.promo.update({ where: { id }, data: { active: on, ...(on ? { startsAt: new Date() } : {}) } });
  await audit(admin.id, on ? "promo.on" : "promo.off", id, "");
  revalidatePath("/admin/promos");
}

export async function deletePromo(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  await db.promo.delete({ where: { id } }).catch(() => {});
  await audit(admin.id, "promo.delete", id, "");
  revalidatePath("/admin/promos");
}
