"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { customAlphabet } from "nanoid";
import * as z from "zod/v4";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { access, limitsFor } from "@/lib/plans";
import { CATEGORIES } from "@/lib/categories";
import { BOOST_DAYS, BOOST_MIN, markBoostPaid, split } from "@/lib/boost";
import { initialize, mockBilling, paystackConfigured, billingCallbackUrl } from "@/lib/paystack";
import { askJSON, VOICE } from "@/lib/ai";
import { fmtMoney } from "@/lib/money";
import { activateSpotlight, spotlightPack } from "@/lib/spotlight";

export type PromoteState = { error?: string; ok?: string } | undefined;
const refId = customAlphabet("abcdefghijkmnpqrstuvwxyz23456789", 16);

async function ownLink(userId: string, id: string) {
  const l = await db.link.findFirst({ where: { id, userId } });
  if (!l) throw new Error("Not found");
  return l;
}

/** Get Found: ask to be listed in Explore. An admin approves it (keeps the directory trustworthy). */
export async function requestListing(_: PromoteState, fd: FormData): Promise<PromoteState> {
  const user = await requireUser();
  if (!limitsFor(user).explore) return { error: access(user).features ? "Explore listing is part of Pro. Upgrade to get found." : "Get Found is part of Pro. Renew to list your business." };
  const link = await ownLink(user.id, String(fd.get("linkId")));
  const category = String(fd.get("category") ?? "");
  if (!CATEGORIES.some((c) => c.key === category)) return { error: "Choose what you sell." };
  if (!link.trustEnabled) return { error: "Turn on your trust page first. Buyers from Explore see it before they chat." };
  if (!link.city.trim()) return { error: "Add your city on the trust page so buyers nearby can find you." };
  if (fd.get("unlist") === "1") {
    await db.link.update({ where: { id: link.id }, data: { listing: "none" } });
    revalidatePath("/dashboard/promote");
    return { ok: "Removed from Explore." };
  }
  await db.link.update({ where: { id: link.id }, data: { category, listing: link.listing === "approved" ? "approved" : "pending", listingNote: "" } });
  revalidatePath("/dashboard/promote");
  return { ok: link.listing === "approved" ? "Saved." : "Sent for review. Most listings are approved within 24 hours." };
}

const Copy = z.object({ headline: z.string().describe("Max 40 characters"), caption: z.string().describe("2-4 short lines, ends with a call to chat on WhatsApp. No link (the ad button carries it).") });

export async function aiBoostCopy(fd: FormData): Promise<{ headline: string; caption: string; by: "ai" | "rules" }> {
  const user = await requireUser();
  const link = await ownLink(user.id, String(fd.get("linkId")));
  const offer = String(fd.get("offer") ?? "").slice(0, 400);
  const audience = String(fd.get("audience") ?? "").slice(0, 200);
  const out = await askJSON(Copy, `${VOICE}\nYou write Instagram/Facebook ad copy that gets people to tap "Send WhatsApp message". Concrete, benefit first, no hype words, no fake urgency, follows Meta ad policies.`,
    `Business: ${link.title}\nCity: ${link.city}\nAbout: ${link.bio}\nDelivery: ${link.deliveryAreas} ${link.deliveryTime}\nOffer: ${offer || "their best products"}\nWho should see it: ${audience || "local buyers"}`, { effort: "low", maxTokens: 1200, name: "ad" });
  if (out) return { ...out, by: "ai" };
  return { headline: link.title.slice(0, 40), caption: `${offer || link.bio || `Shop ${link.title}`}\n${link.deliveryAreas ? `Delivery: ${link.deliveryAreas}.` : ""}\nTap to chat with us on WhatsApp 👇`.replace(/\n\n+/g, "\n"), by: "rules" };
}

const BoostSchema = z.object({
  linkId: z.string(), total: z.coerce.number().int(), days: z.coerce.number().int(),
  cities: z.string().max(200), audience: z.string().max(300), headline: z.string().min(2, "Add a headline").max(60), caption: z.string().min(10, "Add the ad text").max(1000),
});

export async function createBoost(_: PromoteState, fd: FormData): Promise<PromoteState> {
  const user = await requireUser();
  if (!access(user).features) return { error: "Boost is for Pro accounts. Renew to advertise." };
  const p = BoostSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  if (d.total < BOOST_MIN) return { error: `The smallest Boost is ${fmtMoney(BOOST_MIN, "NGN")}.` };
  if (!BOOST_DAYS.includes(d.days)) return { error: "Choose how many days." };
  const link = await ownLink(user.id, d.linkId);
  if (!link.trustEnabled) return { error: "Turn on your trust page first, so people from the ad trust you before they chat." };
  const { adSpend } = split(d.total, limitsFor(user).boostFee);
  const posterId = String(fd.get("posterId") ?? "");
  const poster = posterId ? await db.poster.findFirst({ where: { id: posterId, userId: user.id }, select: { id: true } }) : null;
  const boost = await db.boost.create({ data: { userId: user.id, linkId: link.id, total: d.total, adSpend, days: d.days, cities: d.cities, audience: d.audience, headline: d.headline, caption: d.caption, posterId: poster?.id ?? null } });

  const reference = `al_boost_${refId()}`;
  if (mockBilling()) redirect(`/dashboard/promote/mock?boost=${boost.id}&ref=${reference}`);
  if (!paystackConfigured()) return { error: "Payments aren't set up on this server yet." };
  let url: string;
  try {
    url = (await initialize({ email: user.email, amount: d.total, reference, plan: null, metadata: { kind: "boost", boostId: boost.id, userId: user.id }, callbackUrl: await billingCallbackUrl() })).authorization_url;
  } catch (e) {
    console.error(e);
    return { error: "Paystack didn't respond. Nothing was charged. Please try again." };
  }
  redirect(url);
}

export async function mockPayBoost(fd: FormData) {
  if (!mockBilling()) redirect("/dashboard/promote");
  const user = await requireUser();
  const b = await db.boost.findFirst({ where: { id: String(fd.get("boost")), userId: user.id } });
  if (b) await markBoostPaid(b.id, String(fd.get("ref")));
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/promote?boost=paid");
}

/* ── Top of Explore ── */

/** Starts checkout for a Top of Explore pack. The spot switches on only after Paystack confirms payment. */
export async function buySpotlight(fd: FormData) {
  const user = await requireUser();
  const pack = spotlightPack(fd.get("pack"));
  const link = await db.link.findFirst({ where: { id: String(fd.get("linkId")), userId: user.id, listing: "approved" }, select: { id: true } });
  if (!pack || !link) redirect("/dashboard/promote");
  const reference = `al_spot_${refId()}`;
  if (mockBilling()) redirect(`/dashboard/promote/spotlight?pack=${pack.id}&link=${link.id}&ref=${reference}`);
  if (!paystackConfigured()) redirect("/dashboard/promote?spotlight=error");
  let url = "";
  try {
    url = (await initialize({ email: user.email, amount: pack.price, reference, plan: null, metadata: { kind: "spotlight", pack: pack.id, linkId: link.id, userId: user.id }, callbackUrl: await billingCallbackUrl() })).authorization_url;
  } catch (e) {
    console.error(e);
    redirect("/dashboard/promote?spotlight=error");
  }
  redirect(url);
}

/** Local test checkout only. */
export async function mockPaySpotlight(fd: FormData) {
  if (!mockBilling()) redirect("/dashboard/promote");
  const user = await requireUser();
  const pack = spotlightPack(fd.get("pack"));
  if (pack) await activateSpotlight({ userId: user.id, linkId: String(fd.get("link")), pack: pack.id, reference: String(fd.get("ref")), paid: pack.price });
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/promote?spotlight=paid");
}
