"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod/v4";
import { db } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { startImpersonation, stopImpersonation, getUserId } from "@/lib/auth";
import { EXPLORE_CHANNEL } from "@/lib/categories";
import { deliver } from "@/lib/mail";
import { listingPaths, pingIndexNow } from "@/lib/indexnow";
import { sendVerifyEmail } from "@/lib/mail/messages";
import { access } from "@/lib/plans";
import { askJSON } from "@/lib/ai";
import { fmtMoney } from "@/lib/money";
import { SEGMENTS, type Segment } from "@/lib/admin/segments";

export type AdminState = { ok?: string; error?: string } | undefined;
const DAY = 864e5;
const app = () => process.env.NEXT_PUBLIC_APP_URL ?? "";
const back = (id: string) => revalidatePath(`/admin/users/${id}`);

/* ── Users ── */

/** How long a given plan lasts: from a few hours to 3 months. */
const GIFT_LENGTHS = { "6h": 6 * 3600e3, "1d": DAY, "3d": 3 * DAY, "7d": 7 * DAY, "14d": 14 * DAY, "30d": 30 * DAY, "90d": 90 * DAY } as const;
const giftWords = (ms: number) => (ms < DAY ? `${Math.round(ms / 3600e3)} hours` : `${Math.round(ms / DAY)} day${Math.round(ms / DAY) === 1 ? "" : "s"}`);
const longDate = (d: Date, withTime: boolean) => d.toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", ...(withTime ? { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" } : {}) });

/**
 * Lets a seller try Pro or Business for a while (6 hours to 3 months). It sits on top of whatever
 * they pay for and simply runs out: their own plan and paid dates are never touched, so when it ends
 * they're back exactly where they were. Emails them and shows a notice in Knotfy.
 */
export async function grantPro(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const len = String(fd.get("length") ?? "7d") as keyof typeof GIFT_LENGTHS;
  const ms = GIFT_LENGTHS[len] ?? GIFT_LENGTHS["7d"];
  const tier = fd.get("tier") === "business" ? "business" : "pro";
  const u = await db.user.findUniqueOrThrow({ where: { id } });
  // A second press within 2 minutes is a double click, not a request for more time (and no second email).
  if (u.giftTier === tier && (await db.userNotice.count({ where: { userId: id, title: { startsWith: "You can try " }, createdAt: { gt: new Date(Date.now() - 120_000) } } }))) { back(id); return; }
  // Giving the same level again adds time to a gift that's still running.
  const running = u.giftEndsAt && u.giftEndsAt.getTime() > Date.now() && u.giftTier === tier ? u.giftEndsAt.getTime() : Date.now();
  const until = new Date(running + ms);
  await db.user.update({ where: { id }, data: { giftTier: tier, giftEndsAt: until, giftNoticedAt: null, giftWarnedAt: null } });
  const plan = tier === "business" ? "Business" : "Pro";
  const short = ms < DAY;
  await db.userNotice.deleteMany({ where: { userId: id, readAt: null, title: { startsWith: "You can try " } } }); // only the latest gift pops up
  await db.userNotice.create({ data: { userId: id, title: `You can try ${plan} now 🎉`, body: `A gift from the Knotfy team: ${plan}, free, until ${longDate(until, short)}. Enjoy everything in ${plan}; afterwards your account goes back to how it was.`, ctaLabel: "See what's included", ctaHref: `/dashboard/billing?included=${tier}` } });
  const { sendPlanGranted } = await import("@/lib/mail/messages");
  const mail = await sendPlanGranted(u, { tier, length: giftWords(ms), until: longDate(until, short) }).catch(() => null);
  const emailed = !!mail && "sent" in mail && mail.sent;
  await audit(admin.id, "gift_plan", id, `${plan} for ${giftWords(ms)} (until ${until.toISOString()}) · email ${emailed ? "sent" : "NOT sent (see Admin → Logs)"}`);
  back(id);
  revalidatePath("/dashboard", "layout");
}

/** Ends a given plan now: the seller is back on their own plan at once (with a short notice). */
export async function endGift(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const u = await db.user.findUniqueOrThrow({ where: { id }, select: { giftTier: true, giftEndsAt: true } });
  if (!u.giftEndsAt || u.giftEndsAt.getTime() <= Date.now()) return;
  await db.user.update({ where: { id }, data: { giftEndsAt: new Date() } });
  await audit(admin.id, "gift_end", id, `${u.giftTier} ended early`);
  back(id);
  revalidatePath("/dashboard", "layout");
}

/** Changes the level of the plan a seller pays for (Starter / Pro / Business), keeping their dates. */
export async function setPlanTier(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const tier = String(fd.get("tier"));
  if (!["starter", "pro", "business"].includes(tier)) return;
  const u = await db.user.findUniqueOrThrow({ where: { id }, select: { tier: true } });
  await db.user.update({ where: { id }, data: { tier } });
  await audit(admin.id, "plan_level", id, `${u.tier ?? "pro"} → ${tier}`);
  back(id);
  revalidatePath("/dashboard", "layout");
}

export async function extendTrial(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), days = Math.min(60, Math.max(1, Number(fd.get("days")) || 0));
  const u = await db.user.findUniqueOrThrow({ where: { id } });
  const base = Math.max(Date.now(), u.trialEndsAt?.getTime() ?? 0);
  await db.user.update({ where: { id }, data: { trialEndsAt: new Date(base + days * DAY) } });
  await audit(admin.id, "extend_trial", id, `+${days} days`);
  back(id);
}

export async function endAccess(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const past = new Date(Date.now() - 4 * DAY); // beyond the grace period: links pause now
  await db.user.update({ where: { id }, data: { trialEndsAt: past, ...(fd.get("paid") === "1" ? { planExpiresAt: past, autoRenew: false } : {}) } });
  await audit(admin.id, "end_access", id);
  back(id);
}

export async function suspendUser(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  if (id === admin.id) return;
  const reason = String(fd.get("reason") ?? "").slice(0, 300) || "Policy violation";
  await db.user.update({ where: { id }, data: { suspendedAt: new Date(), suspendReason: reason } });
  await audit(admin.id, "suspend", id, reason);
  back(id);
}

export async function unsuspendUser(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  await db.user.update({ where: { id }, data: { suspendedAt: null, suspendReason: null } });
  await audit(admin.id, "unsuspend", id);
  back(id);
}

export async function setRole(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  if (id === admin.id) return;
  const role = fd.get("role") === "admin" ? "admin" : "user";
  await db.user.update({ where: { id }, data: { role } });
  await audit(admin.id, "set_role", id, role);
  back(id);
}

export async function resendVerifyFor(fd: FormData) {
  const admin = await requireAdmin();
  const u = await db.user.findUniqueOrThrow({ where: { id: String(fd.get("id")) } });
  if (!u.emailVerifiedAt) await sendVerifyEmail(u);
  await audit(admin.id, "resend_verify", u.id);
  back(u.id);
}

export async function viewAsUser(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  await audit(admin.id, "impersonate", id);
  await startImpersonation(id);
  redirect("/dashboard");
}

/** Called from the "Viewing as…" bar inside the seller dashboard. */
export async function stopViewing() {
  const target = await getUserId();
  await stopImpersonation();
  redirect(target ? `/admin/users/${target}` : "/admin");
}

/* ── Moderation ── */

export async function reviewListing(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const approve = fd.get("decision") === "approve";
  const note = String(fd.get("note") ?? "").slice(0, 300);
  const link = await db.link.update({ where: { id }, data: { listing: approve ? "approved" : "rejected", listingNote: approve ? "" : note || "Please complete your trust page details and try again." }, include: { user: true } });
  if (approve) await db.channel.upsert({ where: { linkId_key: { linkId: id, key: EXPLORE_CHANNEL.key } }, update: {}, create: { linkId: id, ...EXPLORE_CHANNEL } });
  await deliver(link.user, approve ? "listing_approved" : "listing_rejected", `${id}:${Date.now()}`, approve ? `${link.title} is live on Knotfy Explore` : "Your Explore listing needs a change", {
    preheader: approve ? "Buyers can now find you by category and city." : "A quick fix and you can ask again.",
    heading: approve ? "You're on Explore 🎉" : "Not approved yet",
    blocks: approve
      ? [{ type: "p", html: `<b>${link.title}</b> now appears in Knotfy Explore and has a page Google can show. Chats from it show up in your dashboard as <b>Knotfy Explore</b>.` }]
      : [{ type: "p", html: "We couldn't approve your listing yet:" }, { type: "note", html: link.listingNote }],
    cta: approve ? { label: "See my listing", url: `${app()}/p/${link.slug}` } : { label: "Update and ask again", url: `${app()}/dashboard/promote` },
  }).catch(() => {});
  await audit(admin.id, approve ? "approve_listing" : "reject_listing", id, note);
  if (approve) pingIndexNow(listingPaths(link)); // tell Bing (and ChatGPT search) about the new page now
  revalidatePath("/admin/moderation");
}

export async function resolveReport(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  await db.report.update({ where: { id }, data: { status: "reviewed" } });
  await audit(admin.id, "resolve_report", id);
  revalidatePath("/admin/moderation");
}

/* ── Boosts ── */

export async function updateBoost(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const step = String(fd.get("step"));
  const b = await db.boost.findUniqueOrThrow({ where: { id }, include: { user: true, link: true } });
  const url = `${app()}/dashboard/promote`;
  if (step === "live") {
    await db.boost.update({ where: { id }, data: { status: "live", startedAt: new Date(), externalId: String(fd.get("externalId") ?? "").slice(0, 80) || null } });
    await deliver(b.user, "boost_live", id, "Your Boost is live 🚀", { preheader: "Watch the chats come in.", heading: "Your ad is live", blocks: [{ type: "p", html: `Your ${b.days}-day Boost for <b>${b.link.title}</b> is now running on Instagram and Facebook. Chats from it arrive tagged <b>AD-</b>.` }], cta: { label: "Watch results", url } }).catch(() => {});
  } else if (step === "complete") {
    const spent = Math.round(Number(fd.get("spent") || 0) * 100) || b.adSpend;
    const reach = Number(fd.get("reach") || 0) || null;
    await db.boost.update({ where: { id }, data: { status: "completed", endedAt: new Date(), spent, reach } });
    await deliver(b.user, "boost_done", id, "Your Boost has finished", { preheader: "Here's what it brought you.", heading: "Boost finished", blocks: [{ type: "rows", items: [{ label: "Ad spend", value: fmtMoney(spent, "NGN") }, ...(reach ? [{ label: "People reached", value: reach.toLocaleString() }] : [])] }, { type: "p", html: "See every chat and sale it brought in your Promote page." }], cta: { label: "See results", url } }).catch(() => {});
  } else if (step === "reject") {
    const note = String(fd.get("note") ?? "").slice(0, 300) || "The ad couldn't meet Instagram/Facebook ad rules.";
    await db.boost.update({ where: { id }, data: { status: "rejected", adminNote: note, endedAt: new Date() } });
    await deliver(b.user, "boost_rejected", id, "We couldn't run your Boost (full refund)", { preheader: "Your money is on its way back.", heading: "Boost not approved", blocks: [{ type: "p", html: `We couldn't run this ad: ${note}` }, { type: "p", html: `We're refunding <b>${fmtMoney(b.total, "NGN")}</b> to your original payment method. It usually arrives in 3–7 working days.` }], cta: { label: "Try a new Boost", url } }).catch(() => {});
  }
  await audit(admin.id, `boost_${step}`, id);
  revalidatePath("/admin/boosts");
}

/* ── Broadcast emails ── */


async function segmentUsers(seg: Segment) {
  const users = await db.user.findMany({ where: { suspendedAt: null }, select: { id: true, email: true, name: true, businessName: true, emailTips: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, _count: { select: { links: true } }, links: { select: { slug: true, title: true }, orderBy: { createdAt: "asc" }, take: 1 } } });
  return seg === "all" ? users : seg === "haspage" ? users.filter((u) => u._count.links > 0) : users.filter((u) => access(u).state === seg);
}

export async function segmentCounts() {
  await requireAdmin();
  const users = await db.user.findMany({ where: { suspendedAt: null }, select: { emailTips: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, _count: { select: { links: true } } } });
  const c: Record<string, number> = { all: users.length, haspage: users.filter((u) => u._count.links > 0).length };
  for (const u of users) { const s = access(u).state; c[s] = (c[s] ?? 0) + 1; }
  return c;
}

const Draft = z.object({ subject: z.string(), heading: z.string(), body: z.string().describe("2-4 short paragraphs separated by blank lines. Plain text."), cta: z.string().describe("Button label, 2-4 words") });

export async function draftBroadcast(fd: FormData) {
  await requireAdmin();
  const brief = String(fd.get("brief") ?? "").slice(0, 600);
  const seg = String(fd.get("segment") ?? "all") as Segment;
  const out = await askJSON(Draft, "You write short, warm emails from Knotfy to sellers who sell on WhatsApp, Instagram and TikTok. The seller is the hero: describe a moment they recognise and what changes for them (buyers trust them, fewer questions, more orders), not Knotfy's features. Plain words, no hype, no fake urgency. Never invent features, prices or numbers the brief doesn't give, and never say Knotfy replies to buyers.", `Audience: ${SEGMENTS[seg] ?? "Everyone"}\nBrief: ${brief}`, { effort: "low", maxTokens: 1500, name: "email" });
  return out ?? { subject: brief.slice(0, 60) || "News from Knotfy", heading: "News from Knotfy", body: brief, cta: "Open my dashboard" };
}

export async function sendBroadcast(_: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdmin();
  const seg = String(fd.get("segment")) as Segment;
  if (!(seg in SEGMENTS)) return { error: "Choose who gets it." };
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 120);
  const heading = String(fd.get("heading") ?? "").trim().slice(0, 120) || subject;
  const body = String(fd.get("body") ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 4000); // forms send \r\n line breaks
  const cta = String(fd.get("cta") ?? "").trim().slice(0, 40) || "Open my dashboard";
  const { DESTINATIONS } = await import("@/lib/admin/segments");
  const href = String(fd.get("href") ?? "/dashboard");
  const dest = href in DESTINATIONS ? href : "/dashboard";
  const popup = fd.get("popup") === "1";
  const { PICTURES } = await import("@/lib/admin/segments");
  const imgIn = String(fd.get("image") ?? "");
  const image = imgIn && imgIn in PICTURES ? imgIn : "";
  if (!subject || body.length < 10) return { error: "Add a subject and a message." };
  // "Send me a test": the exact email to the admin's own inbox and the pop-up in their own dashboard.
  const test = fd.get("mode") === "test";
  if (!test && fd.get("confirm") !== "yes") return { error: "Tick the confirmation box first." };
  let users = test ? [] : await segmentUsers(seg);
  if (test) {
    const me = await db.user.findUnique({ where: { id: admin.id }, select: { id: true, email: true, name: true, businessName: true, emailTips: true, plan: true, planExpiresAt: true, trialEndsAt: true, giftTier: true, giftEndsAt: true, suspendedAt: true, _count: { select: { links: true } }, links: { select: { slug: true, title: true }, orderBy: { createdAt: "asc" }, take: 1 } } });
    if (!me) return { error: "Couldn't find your account." };
    // No page of your own: show a sample link so you still see the "copy this" box.
    users = [{ ...me, links: me.links.length ? me.links : [{ slug: "yourname", title: me.businessName ?? "Your business" }] }];
  }
  const key = `${test ? "bctest" : "bc"}_${Date.now()}`;
  const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);
  // Each person gets their own name, business and link in place of {first}, {business} and {link}.
  const host = app().replace(/^https?:\/\//, "");
  const fill = (t: string, u: (typeof users)[number]) => t
    .replaceAll("{first}", u.name.split(" ")[0] || "there")
    .replaceAll("{business}", u.links[0]?.title ?? u.businessName ?? "your business")
    .replaceAll("{link}", u.links[0] ? `${host}/${u.links[0].slug}` : `${host}/yourname`);
  const withLink = /\{link\}/.test(body);
  let sent = 0, skipped = 0;
  for (const u of users) {
    const b = fill(body, u);
    const r = await deliver(u, test ? "broadcast_test" : "broadcast", key, (test ? "[Test] " : "") + fill(subject, u), {
      preheader: b.replace(/^Hi [^,\n]*,\s*/, "").slice(0, 90), heading: fill(heading, u),
      blocks: [
        ...(image ? [{ type: "image" as const, src: `${app()}${image}`, alt: fill(heading, u) }] : []),
        ...b.split(/\n\s*\n/).map((p) => ({ type: "p" as const, html: esc(p).replace(/\n/g, "<br>") })),
        ...(withLink && u.links[0] ? [{ type: "big" as const, label: "Your Knotfy link (copy this)", value: `${host}/${u.links[0].slug}` }] : []),
      ],
      cta: { label: cta, url: `${app()}${dest}` },
    }, { tips: !test });
    if ("sent" in r && r.sent) sent++; else skipped++;
  }
  // Also a one-time pop-up in their dashboard (everyone in the audience, unsubscribed or not: it isn't an email).
  let popped = 0;
  if (popup && users.length) {
    // The pop-up keeps it short: the first paragraph that isn't just "Hi …," plus their link when used.
    const short = (u: (typeof users)[number]) => {
      const paras = fill(body, u).split(/\n\s*\n/).filter((p) => !/^Hi [^,]*,$/.test(p.trim()));
      const linkPara = withLink ? paras.find((p) => p.includes(host)) : undefined;
      const second = linkPara && linkPara !== paras[0] ? linkPara : paras[1] && (paras[0].length + paras[1].length) < 420 ? paras[1] : "";
      return [paras[0], second].filter(Boolean).join("\n\n").slice(0, 460);
    };
    popped = (await db.userNotice.createMany({ data: users.map((u) => ({ userId: u.id, title: fill(heading, u), body: short(u), ctaLabel: cta, ctaHref: dest, image })) })).count;
  }
  if (test) return sent ? { ok: `Test sent to ${users[0].email}${popup ? ". Open your dashboard (as yourself) to see the pop-up" : ""}. Nobody else got anything.` } : { error: `The test email to ${users[0].email} didn't go out. See Recent failures above.` };
  await audit(admin.id, "broadcast", null, `${SEGMENTS[seg]} · "${subject}" · sent ${sent}, skipped ${skipped}`);
  revalidatePath("/admin/emails");
  return { ok: `Emailed ${sent} ${sent === 1 ? "person" : "people"}${skipped ? ` (${skipped} skipped: unsubscribed or failed)` : ""}${popup ? `; pop-up waiting in ${popped} dashboard${popped === 1 ? "" : "s"}` : ""}.` };
}

/* ── AI assistant ── */
export async function askAdmin(question: string, history: { q: string; a: string }[]) {
  const admin = await requireAdmin();
  const { askAssistant } = await import("@/lib/admin/assistant");
  const r = await askAssistant(question, history);
  await audit(admin.id, "ai_question", null, question.slice(0, 200));
  return r;
}


export async function setReviewStatus(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const status = fd.get("status") === "approved" ? "approved" : fd.get("status") === "hidden" ? "hidden" : "pending";
  await db.review.update({ where: { id }, data: { status } });
  await audit(admin.id, `review_${status}`, id);
  revalidateTag("reviews");
  revalidatePath("/admin/reviews");
}
/* ── Email health ── */

/** Sends a test email to the signed-in admin and reports exactly what the provider said. */
export async function sendTestEmail(): Promise<void> {
  const admin = await requireAdmin();
  const { sendEmail } = await import("@/lib/email");
  const res = await sendEmail({ to: admin.email, subject: "Knotfy test email", html: "<p>If you can read this, Knotfy emails are being delivered.</p>", fromName: "Knotfy" });
  const msg = res.ok ? "sent" : `failed: ${"reason" in res ? res.reason : "unknown"}`;
  if (!res.ok) await db.emailFailure.create({ data: { userId: admin.id, to: admin.email, kind: "test", subject: "Knotfy test email", status: "status" in res ? res.status ?? 0 : 0, reason: String("reason" in res ? res.reason : "").slice(0, 500) } });
  redirect(`/admin/emails?test=${encodeURIComponent(msg)}`);
}

/** Retries welcome emails that never went out (people confirmed in the last 7 days). */
export async function retryWelcomes(): Promise<void> {
  const admin = await requireAdmin();
  const { sendWelcome } = await import("@/lib/mail/messages");
  const missed = await db.user.findMany({ where: { emailVerifiedAt: { gte: new Date(Date.now() - 7 * DAY) }, emailLogs: { none: { kind: "welcome" } } }, select: { id: true, email: true, name: true, emailTips: true }, take: 200 });
  let sent = 0;
  for (const u of missed) if ((await sendWelcome(u).catch(() => null))?.sent) sent++;
  await audit(admin.id, "email.retry_welcome", null, `${sent} of ${missed.length}`);
  redirect(`/admin/emails?test=${encodeURIComponent(`welcome emails sent: ${sent} of ${missed.length}`)}`);
}

/** Change a given plan's level or end date without telling the seller (no email, no notice). */
export async function adjustGiftQuietly(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const tier = fd.get("tier") === "business" ? "business" : "pro";
  const day = String(fd.get("until") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const until = new Date(`${day}T23:59:00+01:00`);
  if (until.getTime() <= Date.now()) return;
  await db.user.update({ where: { id }, data: { giftTier: tier, giftEndsAt: until, giftNoticedAt: null, giftWarnedAt: null } });
  await audit(admin.id, "gift_adjust_quiet", id, `${tier} until ${until.toISOString()} · no email`);
  back(id);
}

/**
 * Deletes an account and everything in it, for good (test accounts). Safety: never an admin or yourself,
 * and only when the account's email is typed exactly. Payments are removed from Knotfy (Paystack keeps
 * its own record). Their WhatsApp number becomes free to use again.
 */
export async function deleteUserForever(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const u = await db.user.findUnique({ where: { id }, select: { id: true, email: true, role: true, name: true } });
  if (!u || u.role === "admin" || u.id === admin.id) return;
  if (String(fd.get("confirm") ?? "").trim().toLowerCase() !== u.email.toLowerCase()) return;
  const wl = fd.get("waitlist") === "1";
  await db.$transaction([
    db.trialClaim.deleteMany({ where: { userId: id } }),
    db.posterPatch.deleteMany({ where: { userId: id } }),
    db.emailFailure.deleteMany({ where: { userId: id } }),
    db.explorePromo.deleteMany({ where: { userId: id } }),
    db.adminEmail.updateMany({ where: { userId: id }, data: { userId: null } }),
    db.assistantMessage.deleteMany({ where: { userId: id } }),
    db.posterAiImage.deleteMany({ where: { userId: id } }),
    db.posterAiGeneration.deleteMany({ where: { userId: id } }),
    db.aiJob.deleteMany({ where: { userId: id } }),
    db.userNotice.deleteMany({ where: { userId: id } }),
    db.studioDraft.deleteMany({ where: { userId: id } }),
    db.referralReward.deleteMany({ where: { OR: [{ referrerId: id }, { referredId: id }] } }),
    db.referralPayout.deleteMany({ where: { userId: id } }),
    db.indexRequest.deleteMany({ where: { userId: id } }),
    db.user.updateMany({ where: { referredById: id }, data: { referredById: null } }),
    ...(wl ? [db.waitlist.deleteMany({ where: { email: u.email.toLowerCase() } })] : []),
    db.user.delete({ where: { id } }), // pages, chats, sales, customers, payments, posters… go with it
  ]);
  await audit(admin.id, "user.delete_forever", id, `${u.name} <${u.email}>${wl ? " + waiting list" : ""}`);
  revalidatePath("/admin/users");
  redirect("/admin/users?deleted=1");
}

/** Testing: send this seller their next-step email now (skips the 2-day spacing). */
export async function sendNextTipNow(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const { sendNextStep } = await import("@/lib/page-progress");
  const r = await sendNextStep(id, true);
  await audit(admin.id, "progress.tip_now", id, r.sent ? `sent: ${r.step}` : `not sent: ${r.reason}`);
  back(id);
}

/** Buyer reviews on seller pages: hide one that breaks the rules, take one down so the buyer can rewrite it, or put it back. */
export async function setBuyerReviewStatus(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), status = String(fd.get("status"));
  if (!["live", "hidden", "redo"].includes(status)) return; // redo: taken down, and the buyer may write it again
  const r = await db.buyerReview.update({ where: { id }, data: { status } }).catch(() => null);
  if (!r) return;
  const link = await db.link.findUnique({ where: { id: r.linkId }, select: { slug: true } });
  await audit(admin.id, `buyer_review.${status}`, null, id);
  revalidatePath("/admin/reviews");
  if (link) revalidatePath(`/p/${link.slug}`);
}
