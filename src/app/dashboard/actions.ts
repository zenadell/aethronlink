"use server";
import { tradeFromForm } from "@/lib/trade";
import { after } from "next/server";
import { listingPaths, pingIndexNow } from "@/lib/indexnow";
import { cookies } from "next/headers";
import { CATEGORIES } from "@/lib/categories";
import { cleanHandle, MAX_SOCIALS, SOCIAL_KEYS, type Social } from "@/lib/socials";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { normalizePhone, phoneOwner, PHONE_TAKEN } from "@/lib/phone";
import { normalizeSlug, slugError } from "@/lib/slug";
import { extractRef } from "@/lib/ref";
import { CHANNEL_PRESETS, TRUST_CHANNEL } from "@/lib/channels";
import { access, googleListed, googleProducts, limitsFor } from "@/lib/plans";
import { forgetSale, recordCustomer } from "@/lib/customers";
import { sendBanSwitch, sendFirstSale, sendLinkCreated } from "@/lib/mail/messages";
import { formatPhone } from "@/lib/phone";
import { BRAND_HOST } from "@/lib/brand";

export type FormState = { error?: string; ok?: string; warn?: string; upgrade?: boolean; fields?: Record<string, string> } | undefined;

async function ownLink(userId: string, linkId: string) {
  const link = await db.link.findFirst({ where: { id: linkId, userId } });
  if (!link) throw new Error("Not found");
  return link;
}

const LinkSchema = z.object({
  title: z.string().trim().min(2, "Give your link a name buyers will recognise").max(60),
  slug: z.string(),
  country: z.string().default("NG"),
  primaryPhone: z.string().min(5, "Enter your WhatsApp number"),
  backupPhone: z.string().optional(),
  message: z.string().max(500, "Keep the message under 500 characters").default(""),
});

export async function createLink(_: FormState, fd: FormData): Promise<FormState> {
  const r = await createLinkCore(fd);
  if (r?.next) redirect(r.next);
  return r;
}

/**
 * Creates a seller's link with every rule in one place (plan limits, reserved names, one account per
 * WhatsApp number, one trial per number, campaign offers). Returns where to go next instead of
 * redirecting, so the guided setup can add photos before moving on.
 */
async function createLinkCore(fd: FormData): Promise<FormState & { next?: string; linkId?: string }> {
  const user = await requireUser();
  const raw = Object.fromEntries(fd) as Record<string, string>;
  const p = LinkSchema.safeParse(raw);
  if (!p.success) return { error: p.error.issues[0].message, fields: raw };
  const acc = access(user);
  const owned = await db.link.count({ where: { userId: user.id } });
  if (acc.state === "expired" || acc.state === "suspended") return { error: "Your plan has ended. Renew Pro to create links.", upgrade: true, fields: raw };
  const lim = limitsFor(user);
  if (owned >= Math.max(lim.links, acc.state === "new" ? 1 : 0)) return { error: lim.links <= 1 ? "Starter includes one link. Upgrade to Pro for up to 5 (one per brand or product line)." : `Your plan includes ${lim.links} links. Upgrade for more.`, upgrade: true, fields: raw };
  const slug = normalizeSlug(p.data.slug);
  const se = slugError(slug);
  if (se) return { error: `Link name: ${se}`, fields: raw };
  const primary = normalizePhone(p.data.primaryPhone, p.data.country);
  if (!primary) return { error: "That WhatsApp number doesn't look valid for the selected country", fields: raw };
  let backup: string | null = null;
  if (p.data.backupPhone?.trim()) {
    backup = normalizePhone(p.data.backupPhone, p.data.country);
    if (!backup) return { error: "The backup number doesn't look valid", fields: raw };
    if (backup === primary) return { error: "Backup number must be different from your main number", fields: raw };
  }
  if (await db.link.findUnique({ where: { slug } })) return { error: `${BRAND_HOST}/${slug} is already taken`, fields: raw };
  { // a name reserved on the waiting list belongs to that person
    const { reservedBy } = await import("@/lib/launch");
    const r = await reservedBy(slug);
    if (r && r.email !== user.email.toLowerCase()) return { error: `${BRAND_HOST}/${slug} is already taken`, fields: raw };
  }
  // One WhatsApp number = one Knotfy account (a second account can't reuse it for another trial or plan).
  if ((await phoneOwner(primary, user.id))?.owner === "other") return { error: PHONE_TAKEN, fields: raw };
  if (backup && (await phoneOwner(backup, user.id))?.owner === "other") return { error: "Your backup number is already on another Knotfy account. Use a different backup number.", fields: raw };

  // One free trial per WhatsApp number (a new email doesn't get a new trial). The trial itself starts
  // on the next screen, where the seller adds a card (7 days) or picks the short no-card trial.
  let trialBlocked = false;
  if (acc.state === "new") {
    const claim = await db.trialClaim.findUnique({ where: { phone: primary } });
    if (claim && claim.userId !== user.id) trialBlocked = true;
    else await db.trialClaim.upsert({ where: { phone: primary }, update: {}, create: { phone: primary, userId: user.id } });
  }

  const link = await db.link.create({
    data: {
      userId: user.id, slug, title: p.data.title, primaryPhone: primary, backupPhone: backup, message: p.data.message,
      category: CATEGORIES.some((c) => c.key === raw.category) ? raw.category : "",
      landing: "page", trustEnabled: true,
      channels: { create: [...CHANNEL_PRESETS.filter((c) => ["ig", "status", "tt", "fb"].includes(c.key)).map(({ key, name, prefix }) => ({ key, name, prefix })), { ...TRUST_CHANNEL }] },
    },
    include: { channels: true },
  });
  await sendLinkCreated(user, link).catch(() => {});
  // Came through a campaign link (knotfy.com/go/...) and this number never had a trial or plan: the offer starts now.
  const offer = !trialBlocked && acc.state === "new" ? await (await import("@/lib/campaigns")).startCampaignOffer(user).catch(() => null) : null;
  if (googleListed(user) || offer) pingIndexNow([`/p/${link.slug}`]); // Pro and Business pages go to search engines
  if (!user.businessName) await db.user.update({ where: { id: user.id }, data: { businessName: p.data.title } });
  const next = trialBlocked ? `/dashboard/billing?trial=used&link=${link.id}`
    : acc.state === "new" && !offer ? `/dashboard/start-trial?link=${link.id}`
    : `/dashboard/links/${link.id}?created=1`;
  return { next, linkId: link.id };
}

/** Guided setup sends trade mode as JSON; turn it into the form fields tradeFromForm reads. */
function tradeForm(raw: string) { const f = new FormData(); try { const j = JSON.parse(raw); f.set("tradeOn", j.on ? "1" : "0"); f.set("tradeName", String(j.trade ?? "")); } catch {} return f; }

/** Guided setup (one question at a time): creates the page with the same rules, then saves city and description. */
export async function createGuided(fd: FormData): Promise<{ error?: string; field?: "name" | "phone"; next?: string; linkId?: string }> {
  const r = await createLinkCore(fd);
  if (!r?.linkId) {
    const e = r?.error ?? "Something went wrong. Please try again.";
    return { error: e, field: /number|WhatsApp|phone/i.test(e) ? "phone" : /link|name|taken/i.test(e) ? "name" : undefined };
  }
  const city = String(fd.get("city") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const bio = String(fd.get("bio") ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  const categoryLabel = String(fd.get("category") ?? "") === "other" ? String(fd.get("categoryLabel") ?? "").replace(/\s+/g, " ").trim().slice(0, 40) : "";
  await db.link.update({ where: { id: r.linkId }, data: { ...(city ? { city } : {}), ...(bio ? { bio } : {}), ...(categoryLabel ? { categoryLabel } : {}), ...(fd.get("trade") ? { trade: tradeFromForm(tradeForm(String(fd.get("trade")))) } : {}) } }).catch(() => null);
  return { next: r.next, linkId: r.linkId };
}

export async function updateLink(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("id")));
  const raw = Object.fromEntries(fd) as Record<string, string>;
  const p = LinkSchema.omit({ slug: true }).safeParse(raw);
  if (!p.success) return { error: p.error.issues[0].message };
  const primary = normalizePhone(p.data.primaryPhone, p.data.country);
  if (!primary) return { error: "That WhatsApp number doesn't look valid" };
  let backup: string | null = null;
  if (p.data.backupPhone?.trim()) {
    backup = normalizePhone(p.data.backupPhone, p.data.country);
    if (!backup) return { error: "The backup number doesn't look valid" };
    if (backup === primary) return { error: "Backup number must be different from your main number" };
  }
  if (primary !== link.primaryPhone && (await phoneOwner(primary, user.id))?.owner === "other") return { error: PHONE_TAKEN };
  if (backup && backup !== link.backupPhone && (await phoneOwner(backup, user.id))?.owner === "other") return { error: "Your backup number is already on another Knotfy account. Use a different backup number." };
  await db.link.update({
    where: { id: link.id },
    data: { title: p.data.title, primaryPhone: primary, ...(primary !== link.primaryPhone ? { phoneSince: new Date() } : {}), backupPhone: backup, useBackup: backup ? link.useBackup : false, message: p.data.message, stampRef: fd.get("stampRef") === "on" },
  });
  revalidatePath("/dashboard", "layout");
  return { ok: "Saved. Your link and QR codes now use these settings." };
}

export async function setStatus(fd: FormData) {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("id")));
  await db.link.update({ where: { id: link.id }, data: { status: link.status === "active" ? "paused" : "active" } });
  revalidatePath("/dashboard", "layout");
}

/** Ban switch: route one link (or every link) to its backup number. */
export async function setBackup(fd: FormData) {
  const user = await requireUser();
  const on = fd.get("on") === "1";
  const id = fd.get("id");
  let affected: { primaryPhone: string; backupPhone: string | null }[] = [];
  if (id) {
    const link = await ownLink(user.id, String(id));
    if (!link.backupPhone) return;
    await db.link.update({ where: { id: link.id }, data: { useBackup: on } });
    affected = [link];
  } else {
    affected = await db.link.findMany({ where: { userId: user.id, backupPhone: { not: null } } });
    await db.link.updateMany({ where: { userId: user.id, backupPhone: { not: null } }, data: { useBackup: on } });
  }
  if (affected.length) {
    const phone = on ? affected[0].backupPhone! : affected[0].primaryPhone;
    await sendBanSwitch(user, { on, phone: formatPhone(phone), count: affected.length }).catch(() => {});
  }
  revalidatePath("/dashboard", "layout");
}

export async function deleteLink(fd: FormData) {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("id")));
  await db.link.delete({ where: { id: link.id } });
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/links");
}

export async function addChannel(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("linkId")));
  const lim = limitsFor(user);
  const used = await db.channel.count({ where: { linkId: link.id, key: { not: TRUST_CHANNEL.key } } });
  if (used >= lim.channels) return { error: access(user).features ? `Your plan includes ${lim.channels} channels. Upgrade to Pro for unlimited.` : "Your plan has ended. Renew to add channels.", upgrade: true };
  const preset = CHANNEL_PRESETS.find((c) => c.key === fd.get("preset"));
  let key: string, name: string, prefix: string;
  if (preset) ({ key, name, prefix } = preset);
  else {
    name = String(fd.get("name") ?? "").trim();
    if (name.length < 2) return { error: "Name the channel, e.g. “Ankara drop video”" };
    key = normalizeSlug(name).slice(0, 24).replace(/-$/, "");
    prefix = name.replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "C";
  }
  if (await db.channel.findUnique({ where: { linkId_key: { linkId: link.id, key } } })) return { error: `You already have a “${name}” channel` };
  await db.channel.create({ data: { linkId: link.id, key, name, prefix } });
  revalidatePath(`/dashboard/links/${link.id}`);
  return { ok: `Added ${name}` };
}

export async function deleteChannel(fd: FormData) {
  const user = await requireUser();
  const ch = await db.channel.findFirst({ where: { id: String(fd.get("id")), link: { userId: user.id } } });
  if (ch) await db.channel.delete({ where: { id: ch.id } });
  revalidatePath("/dashboard", "layout");
}

export async function logSale(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const text = String(fd.get("ref") ?? "");
  const amountRaw = String(fd.get("amount") ?? "").replace(/[^\d.]/g, "");
  const amount = Math.round(parseFloat(amountRaw) * 100);
  const keep = { ref: text, amount: amountRaw, customerName: String(fd.get("customerName") ?? ""), customerPhone: String(fd.get("customerPhone") ?? ""), note: String(fd.get("note") ?? "") };
  if (!amount || amount <= 0) return { error: "Enter the amount the buyer paid", fields: keep };
  const note = keep.note.trim().slice(0, 200) || null;
  const source = ["ai_text", "ai_image"].includes(String(fd.get("source"))) ? String(fd.get("source")) : "manual";

  let linkId: string, channelId: string | null = null, handoffId: string | null = null, credit = "Sale logged.";
  const ref = extractRef(text);
  if (ref) {
    const h = await db.handoff.findFirst({ where: { ref, link: { userId: user.id } }, include: { sale: true, channel: true } });
    if (!h) return { error: `No chat with ref ${ref} found on your links. Check the code, or remove it and choose the channel.`, fields: keep };
    if (h.sale) return { error: `A sale is already logged for ${ref}`, fields: keep };
    ({ linkId, channelId } = h);
    handoffId = h.id;
    credit = `Logged. ${h.channel?.name ?? "Direct link"} just earned you that sale.`;
  } else {
    // No ref: attribute to a chosen channel (or direct).
    const target = String(fd.get("channel") ?? "");
    if (!target) return { error: "Paste the buyer's message (it contains the ref), or choose where the sale came from", fields: keep };
    const [l, c] = target.split(":");
    await ownLink(user.id, l);
    if (c && !(await db.channel.findFirst({ where: { id: c, linkId: l } }))) return { error: "Unknown channel" };
    linkId = l; channelId = c || null;
  }

  const link = await db.link.findUniqueOrThrow({ where: { id: linkId } });
  const customer = await recordCustomer({ userId: user.id, name: keep.customerName, phone: keep.customerPhone, area: String(fd.get("area") ?? ""), amount, sellerPhone: link.primaryPhone });
  await db.sale.create({ data: { linkId, channelId, handoffId, amount, currency: user.currency, note, source, customerId: customer?.id ?? null } });
  if ((await db.sale.count({ where: { link: { userId: user.id } } })) === 1) {
    const ch = channelId ? await db.channel.findUnique({ where: { id: channelId } }) : null;
    await sendFirstSale(user, { amount, channel: ch?.name ?? "your direct link" }).catch(() => {});
  }
  revalidatePath("/dashboard", "layout");
  return { ok: customer && customer.orders > 1 ? `${credit} ${customer.name} has now bought ${customer.orders} times.` : credit };
}

export async function deleteSale(fd: FormData) {
  const user = await requireUser();
  const s = await db.sale.findFirst({ where: { id: String(fd.get("id")), link: { userId: user.id } } });
  if (s) { await db.sale.delete({ where: { id: s.id } }); await forgetSale(s); }
  revalidatePath("/dashboard", "layout");
}

export async function setCurrency(fd: FormData) {
  const user = await requireUser();
  const c = String(fd.get("currency"));
  await db.user.update({ where: { id: user.id }, data: { currency: c } });
  revalidatePath("/dashboard", "layout");
}

const clip = (v: FormDataEntryValue | null, n: number) => String(v ?? "").trim().slice(0, n);

export async function updateTrust(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("id")));
  const enabled = true; // the profile page is always on; landing choice decides who sees it first
  const handle = (v: FormDataEntryValue | null) => clip(v, 40).replace(/^@/, "").replace(/[^a-zA-Z0-9._]/g, "");
  await db.link.update({
    where: { id: link.id },
    data: {
      trustEnabled: enabled,
      bio: clip(fd.get("bio"), 280),
      city: clip(fd.get("city"), 60),
      deliveryTime: clip(fd.get("deliveryTime"), 120),
      deliveryAreas: clip(fd.get("deliveryAreas"), 200),
      paymentMethods: clip(fd.get("paymentMethods"), 200),
      refundPolicy: clip(fd.get("refundPolicy"), 400),
      instagram: handle(fd.get("instagram")),
      tiktok: handle(fd.get("tiktok")),
      ...(fd.has("tradeOn") ? { trade: tradeFromForm(fd) } : {}),
      ...(fd.has("motto") ? { motto: clip(fd.get("motto"), 60) } : {}),
      ...(fd.has("category") ? (() => {
        const c = String(fd.get("category") ?? "");
        return CATEGORIES.some((x) => x.key === c) ? { category: c, categoryLabel: c === "other" ? clip(fd.get("categoryLabel"), 40) : "" } : {};
      })() : {}),
    },
  });
  if (enabled) {
    await db.channel.upsert({
      where: { linkId_key: { linkId: link.id, key: TRUST_CHANNEL.key } },
      update: {},
      create: { linkId: link.id, ...TRUST_CHANNEL },
    });
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath(`/p/${link.slug}`);
  if (link.listing === "approved") pingIndexNow(listingPaths({ slug: link.slug, category: link.category, city: clip(fd.get("city"), 60) }));
  else if (link.listing !== "rejected" && (await (await import("@/lib/google-fast")).onGoogle(user, link.id))) pingIndexNow([`/p/${link.slug}`]);
  return { ok: "Saved" };
}

/* ── Profile page: logo, product photos, socials ── */
const JPEG = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
const MAX_PHOTOS = 6;

/** Photos changed: mark the page as updated (the sitemap date tells Google to re-read it) and ping Bing now. */
async function photosChanged(linkId: string, slug: string, user: Parameters<typeof googleListed>[0]) {
  await db.link.update({ where: { id: linkId }, data: { updatedAt: new Date() } }).catch(() => {});
  if (await (await import("@/lib/google-fast")).onGoogle(user, linkId)) pingIndexNow([`/p/${slug}`]);
}

export async function uploadPhoto(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("linkId")));
  const k = fd.get("kind");
  const kind = k === "logo" ? "logo" : k === "banner" ? "banner" : "photo";
  const m = String(fd.get("image") ?? "").match(JPEG);
  if (!m) return { error: "That image couldn't be read. Try a JPG or PNG photo." };
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length > 700_000) return { error: "That photo is too large. Try a smaller one." };
  if (kind === "logo" || kind === "banner") {
    // A new banner photo also replaces the banner video, if there was one.
    await db.linkPhoto.deleteMany({ where: { linkId: link.id, kind: kind === "banner" ? { in: ["banner", "bannervideo"] } : kind } });
  } else if ((await db.linkPhoto.count({ where: { linkId: link.id, kind: "photo" } })) >= MAX_PHOTOS) {
    return { error: `You can show up to ${MAX_PHOTOS} photos. Remove one to add another.` };
  }
  // "Change cover" puts the new photo first (the first photo is the cover); otherwise it goes last.
  const first = kind === "photo" && fd.get("first") === "1";
  const edge = await db.linkPhoto.findFirst({ where: { linkId: link.id, kind }, orderBy: { position: first ? "asc" : "desc" }, select: { position: true } });
  const pName = kind === "photo" ? String(fd.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 80) : "";
  const pPrice = kind === "photo" ? Number(String(fd.get("price") ?? "").replace(/[^0-9.]/g, "")) : NaN;
  await db.linkPhoto.create({ data: { linkId: link.id, kind, data: new Uint8Array(bytes), position: first ? (edge?.position ?? 1) - 1 : (edge?.position ?? -1) + 1, name: pName, price: Number.isFinite(pPrice) && pPrice > 0 && pPrice <= 1e9 ? Math.round(pPrice * 100) : null } });
  await photosChanged(link.id, link.slug, user);
  revalidatePath(`/dashboard/links/${link.id}`);
  revalidatePath("/dashboard/profile");
  revalidatePath(`/p/${link.slug}`);
  return { ok: kind === "logo" ? "Logo updated." : kind === "banner" ? "Banner updated." : first ? "Cover updated." : "Photo added." };
}

/**
 * The banner video: the small silent clip made in the seller's browser (lib/banner-clip.ts) and its first frame, which is
 * saved as the banner photo. Everything that knows the banner photo keeps working, and it shows until the clip loads.
 */
export async function uploadBannerVideo(fd: FormData): Promise<{ ok: true; videoId: string; photoId: string } | { ok: false; error: string }> {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("linkId")));
  const { featureFor } = await import("@/lib/features");
  if (!(await featureFor("bannerVideo", user))) return { ok: false, error: "Banner videos are coming soon." };
  const still = String(fd.get("poster") ?? "").match(JPEG);
  const file = fd.get("video");
  if (!still || !(file instanceof Blob)) return { ok: false, error: "That video couldn't be read. Try another one." };
  const poster = Buffer.from(still[1], "base64");
  if (file.size > 3 * 1024 * 1024 || poster.length > 700_000) return { ok: false, error: "That video is too large. Try a shorter one." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mp4 = Buffer.from(bytes.subarray(4, 8)).toString("latin1") === "ftyp";
  const webm = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (!mp4 && !webm) return { ok: false, error: "That video couldn't be read. Try another one." };
  const { checkStills, watchClip } = await import("@/lib/clip-check");
  const bad = await checkStills(poster, fd.getAll("frame").map(String), link.slug);
  if (bad) return { ok: false, error: bad };
  const [, photo, video] = await db.$transaction([
    db.linkPhoto.deleteMany({ where: { linkId: link.id, kind: { in: ["banner", "bannervideo"] } } }),
    db.linkPhoto.create({ data: { linkId: link.id, kind: "banner", data: new Uint8Array(poster) }, select: { id: true } }),
    db.linkPhoto.create({ data: { linkId: link.id, kind: "bannervideo", data: bytes }, select: { id: true } }),
  ]);
  await photosChanged(link.id, link.slug, user);
  revalidatePath("/dashboard/profile");
  revalidatePath(`/p/${link.slug}`);
  after(() => watchClip(video.id, photo.id));
  return { ok: true, videoId: video.id, photoId: photo.id };
}

export async function deletePhoto(fd: FormData) {
  const user = await requireUser();
  const photo = await db.linkPhoto.findFirst({ where: { id: String(fd.get("id")), link: { userId: user.id } }, select: { id: true, kind: true, link: { select: { id: true, slug: true } } } });
  if (!photo) return;
  await db.linkPhoto.delete({ where: { id: photo.id } });
  if (photo.kind === "banner") await db.linkPhoto.deleteMany({ where: { linkId: photo.link.id, kind: "bannervideo" } }); // the photo is the video's first frame
  await photosChanged(photo.link.id, photo.link.slug, user);
  revalidatePath("/dashboard/profile");
  revalidatePath(`/dashboard/links/${photo.link.id}`);
  revalidatePath(`/p/${photo.link.slug}`);
}

/** A product photo's name and price (both optional). */
export async function updatePhotoDetails(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const photo = await db.linkPhoto.findFirst({ where: { id: String(fd.get("id")), kind: "photo", link: { userId: user.id } }, select: { id: true, link: { select: { id: true, slug: true } } } });
  if (!photo) return { error: "That photo is gone. Refresh and try again." };
  const name = String(fd.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const rawPrice = String(fd.get("price") ?? "").replace(/[^0-9.]/g, "");
  const n = rawPrice ? Number(rawPrice) : NaN;
  if (rawPrice && (!Number.isFinite(n) || n <= 0 || n > 1e13)) return { error: "Enter the price as a number, like 25000." };
  const minor = rawPrice ? Math.round(n * 100) : null;
  const big = minor != null && minor > 2_000_000_000; // too big for the price column (houses, land)
  const place = String(fd.get("place") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  await db.linkPhoto.update({ where: { id: photo.id }, data: { name, price: big ? null : minor, bigPrice: big ? minor : null, ...(fd.has("place") ? { place } : {}) } });
  await photosChanged(photo.link.id, photo.link.slug, user);
  if (name && googleProducts(user)) pingIndexNow([`/p/${photo.link.slug}/item/${photo.id}`]);
  revalidatePath("/dashboard/profile");
  revalidatePath(`/p/${photo.link.slug}`);
  revalidatePath(`/p/${photo.link.slug}/item/${photo.id}`);
  return { ok: "Saved" };
}

export async function updateSocials(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("linkId")));
  let raw: unknown = [];
  try { raw = JSON.parse(String(fd.get("socials") ?? "[]")); } catch {}
  const list: Social[] = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    if (!x || !SOCIAL_KEYS.includes(x.p)) continue;
    const h = cleanHandle(x.p, String(x.h ?? ""));
    if (h && !list.some((y) => y.p === x.p && y.h === h)) list.push({ p: x.p, h });
  }
  // Per plan: Starter 2, Pro 5, Business all. Links saved before a downgrade are kept (only the allowed ones show).
  const { limitsFor } = await import("@/lib/plans");
  const { readSocials } = await import("@/lib/socials");
  const allowed = limitsFor(user).socials;
  const had = readSocials(link.socials, { instagram: link.instagram, tiktok: link.tiktok }).length;
  if (list.length > allowed && list.length > had) return { error: `Your plan shows up to ${allowed} social links. Upgrade to show more.` };
  const ig = list.find((x) => x.p === "instagram")?.h ?? "", tt = list.find((x) => x.p === "tiktok")?.h ?? "";
  await db.link.update({ where: { id: link.id }, data: { socials: JSON.stringify(list.slice(0, MAX_SOCIALS)), instagram: ig, tiktok: tt } });
  // Check the accounts we can really check (YouTube, Telegram, websites). Only a clear "not found" counts.
  const { checkSocial, VERIFIABLE } = await import("@/lib/social-check");
  const checks = await Promise.all(list.filter((x) => VERIFIABLE.includes(x.p)).map(async (x) => ({ x, r: await checkSocial(x.p, x.h) })));
  const missing = checks.filter((c) => c.r === "missing").map((c) => `${c.x.p}:${c.x.h}`);
  const ckKey = `socialcheck:${link.id}`;
  await db.setting.upsert({ where: { key: ckKey }, create: { key: ckKey, value: JSON.stringify(missing) }, update: { value: JSON.stringify(missing) } }).catch(() => null);
  revalidatePath("/dashboard/profile");
  revalidatePath(`/dashboard/links/${link.id}`);
  revalidatePath(`/p/${link.slug}`);
  const { PLATFORMS: PL } = await import("@/lib/socials");
  const warn = missing.length ? `We couldn't find ${missing.map((m) => { const [p, h] = m.split(":"); return `${PL[p as keyof typeof PL].show(h)} on ${PL[p as keyof typeof PL].name}`; }).join(" or ")}. Check the spelling, then save again.` : undefined;
  return { ok: list.length ? "Socials saved." : "Socials cleared.", warn };
}

export async function setWeeklyReport(fd: FormData) {
  const user = await requireUser();
  if (fd.get("on") === "1" && !limitsFor(user).weeklyEmail) redirect("/dashboard/billing");
  await db.user.update({ where: { id: user.id }, data: { weeklyReport: fd.get("on") === "1" } });
  revalidatePath("/dashboard/report");
}

/* ── Link preview (what WhatsApp shows when the link is shared) ── */
const MAX_PREVIEW = 700_000; // bytes after decoding; the browser sends ~100–250 KB

export async function updatePreview(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("id")));
  const image = String(fd.get("image") ?? "");
  const data: { previewTitle: string; previewText: string; previewImage?: Uint8Array<ArrayBuffer> | null; previewAt: Date } = {
    previewTitle: clip(fd.get("previewTitle"), 70),
    previewText: clip(fd.get("previewText"), 160),
    previewAt: new Date(),
  };
  if (image === "remove") data.previewImage = null;
  else if (image) {
    const m = image.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return { error: "That image couldn't be read. Try a JPG or PNG photo." };
    const bytes = Buffer.from(m[1], "base64");
    if (bytes.length > MAX_PREVIEW) return { error: "That image is too large. Try a smaller photo." };
    data.previewImage = new Uint8Array(bytes);
  }
  await db.link.update({ where: { id: link.id }, data });
  revalidatePath(`/dashboard/links/${link.id}`);
  return { ok: "Saved. Links you share from now on will show this preview." };
}

/** Where a tap lands: straight in the WhatsApp chat, or the trust page first. */
export async function setLanding(fd: FormData) {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("linkId")));
  const landing = fd.get("landing") === "page" ? "page" : "direct";
  const channelId = String(fd.get("channelId") ?? "");
  if (channelId) await db.channel.updateMany({ where: { id: channelId, linkId: link.id }, data: { landing } });
  else await db.link.update({ where: { id: link.id }, data: { landing } });
  revalidatePath(`/dashboard/links/${link.id}`);
}

/** The main switch: where a tap on this link, and on every tracked link made from it, lands. */
export async function setLandingAll(linkId: string, to: "page" | "direct") {
  const user = await requireUser();
  const link = await ownLink(user.id, linkId);
  const landing = to === "page" ? "page" : "direct";
  await db.$transaction([
    db.link.update({ where: { id: link.id }, data: { landing } }),
    db.channel.updateMany({ where: { linkId: link.id, key: { not: "page" } }, data: { landing } }),
  ]);
  revalidatePath("/dashboard/profile"); revalidatePath("/dashboard/links"); revalidatePath(`/dashboard/links/${link.id}`);
  return { ok: true as const };
}

/** v2: the seller's online store, shown on their profile as "Visit my store". */
export async function updateShop(linkId: string, raw: string) {
  const user = await requireUser();
  const { featureFor } = await import("@/lib/features");
  if (!(await featureFor("shop", user))) return { ok: false as const, error: "Coming soon." };
  const link = await ownLink(user.id, linkId);
  const { cleanShopUrl } = await import("@/lib/shops");
  const url = cleanShopUrl(raw);
  if (url === null) return { ok: false as const, error: "That doesn't look like a store address. Paste the link to your store, e.g. yourstore.shoppwith.com" };
  await db.link.update({ where: { id: link.id }, data: { shopUrl: url } });
  revalidatePath("/dashboard/profile"); revalidatePath(`/p/${link.slug}`);
  return { ok: true as const };
}

/** Drop the custom share preview: the link goes back to the card made from the profile (cover, logo, bio). */
export async function resetLinkPreview(linkId: string) {
  const user = await requireUser();
  const link = await ownLink(user.id, linkId);
  await db.link.update({ where: { id: link.id }, data: { previewImage: null, previewTitle: "", previewText: "", previewAt: new Date() } });
  revalidatePath("/dashboard/profile"); revalidatePath(`/dashboard/links/${link.id}`);
  return { ok: true as const };
}

/* ── Account settings ── */
export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = clip(fd.get("name"), 60);
  if (name.length < 2) return { error: "Tell us your name" };
  await db.user.update({ where: { id: user.id }, data: { name, businessName: clip(fd.get("businessName"), 60) || null } });
  revalidatePath("/dashboard", "layout");
  return { ok: "Saved." };
}

export async function setEmailPref(fd: FormData) {
  const user = await requireUser();
  const on = fd.get("on") === "1";
  const what = fd.get("what");
  if (what === "report") {
    if (on && !limitsFor(user).weeklyEmail) redirect("/dashboard/billing");
    await db.user.update({ where: { id: user.id }, data: { weeklyReport: on } });
  } else if (what === "tips") {
    await db.user.update({ where: { id: user.id }, data: { emailTips: on } });
  }
  revalidatePath("/dashboard/settings");
}


/* ── Reviews: a seller's review of Knotfy (shown on the website after approval) ── */
export async function submitReview(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const rating = Number(fd.get("rating"));
  const quote = clip(fd.get("quote"), 400);
  const name = clip(fd.get("name"), 60) || user.name;
  const business = clip(fd.get("business"), 80);
  if (!(rating >= 1 && rating <= 5)) return { error: "Tap a star rating first." };
  if (quote.length < 10) return { error: "Write a sentence or two about your experience." };
  const link = await db.link.findFirst({ where: { userId: user.id }, select: { city: true } });
  await db.review.upsert({
    where: { userId: user.id },
    create: { userId: user.id, rating, quote, name, business, city: link?.city ?? "" },
    update: { rating, quote, name, business, status: "pending" },
  });
  revalidateTag("reviews");
  revalidatePath("/dashboard");
  return { ok: "We read every review. Good ones may appear on our website once approved." };
}

export async function snoozeReview() {
  (await cookies()).set("kn_review_snooze", "1", { maxAge: 14 * 864e2, path: "/", sameSite: "lax", httpOnly: true });
  revalidatePath("/dashboard");
}

/** The seller tapped "Check it opens" on a social link: remember it's confirmed (it opened their real page). */
export async function confirmSocial(linkId: string, p: string, h: string) {
  const user = await requireUser();
  const link = await ownLink(user.id, linkId);
  const key = `socialok:${link.id}`;
  const cur = await db.setting.findUnique({ where: { key } }).catch(() => null);
  let list: string[] = [];
  try { list = cur ? JSON.parse(cur.value) : []; } catch {}
  const item = `${p}:${h}`.slice(0, 120);
  if (!list.includes(item)) list = [...list, item].slice(-20);
  await db.setting.upsert({ where: { key }, create: { key, value: JSON.stringify(list) }, update: { value: JSON.stringify(list) } }).catch(() => null);
}
