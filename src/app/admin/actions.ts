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

/** Gives a seller a paid plan for free: sets the plan level (Pro or Business) and the end date, emails them and shows a notice in Knotfy. */
export async function grantPro(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), days = Math.min(400, Math.max(1, Number(fd.get("days")) || 0));
  const tier = fd.get("tier") === "business" ? "business" : "pro";
  const u = await db.user.findUniqueOrThrow({ where: { id } });
  const base = Math.max(Date.now(), u.planExpiresAt?.getTime() ?? 0);
  const until = new Date(base + days * DAY);
  // Before: only the end date changed, so a Starter seller stayed on Starter. The level is set now too.
  await db.user.update({ where: { id }, data: { plan: "seller", tier, planInterval: u.planInterval ?? "monthly", planExpiresAt: until } });
  const plan = tier === "business" ? "Business" : "Pro";
  await db.userNotice.create({ data: { userId: id, title: `You've been upgraded to ${plan} 🎉`, body: `A gift from the Knotfy team: ${plan}, free, until ${until.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Enjoy everything in ${plan}.`, ctaLabel: "See my plan", ctaHref: "/dashboard/billing" } });
  const { sendPlanGranted } = await import("@/lib/mail/messages");
  const mail = await sendPlanGranted(u, { tier, days, until }).catch(() => null);
  const emailed = !!mail && "sent" in mail && mail.sent;
  await audit(admin.id, "grant_pro", id, `${plan} +${days} days · email ${emailed ? "sent" : "NOT sent (see Admin → Emails / Logs)"}`);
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
  const users = await db.user.findMany({ where: { suspendedAt: null }, select: { id: true, email: true, name: true, emailTips: true, plan: true, planExpiresAt: true, trialEndsAt: true, suspendedAt: true } });
  return seg === "all" ? users : users.filter((u) => access(u).state === seg);
}

export async function segmentCounts() {
  await requireAdmin();
  const users = await db.user.findMany({ where: { suspendedAt: null }, select: { emailTips: true, plan: true, planExpiresAt: true, trialEndsAt: true, suspendedAt: true } });
  const c: Record<string, number> = { all: users.length };
  for (const u of users) { const s = access(u).state; c[s] = (c[s] ?? 0) + 1; }
  return c;
}

const Draft = z.object({ subject: z.string(), heading: z.string(), body: z.string().describe("2-4 short paragraphs separated by blank lines. Plain text."), cta: z.string().describe("Button label, 2-4 words") });

export async function draftBroadcast(fd: FormData) {
  await requireAdmin();
  const brief = String(fd.get("brief") ?? "").slice(0, 600);
  const seg = String(fd.get("segment") ?? "all") as Segment;
  const out = await askJSON(Draft, "You write short, warm, specific product emails for Knotfy, a tool for Nigerian WhatsApp sellers (tracked links, AI studio, Explore directory, Boost ads). Plain words, no hype, no fake urgency. Never invent features, prices or numbers that the brief doesn't give.", `Audience: ${SEGMENTS[seg] ?? "Everyone"}\nBrief: ${brief}`, { effort: "low", maxTokens: 1500, name: "email" });
  return out ?? { subject: brief.slice(0, 60) || "News from Knotfy", heading: "News from Knotfy", body: brief, cta: "Open my dashboard" };
}

export async function sendBroadcast(_: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdmin();
  const seg = String(fd.get("segment")) as Segment;
  if (!(seg in SEGMENTS)) return { error: "Choose who gets it." };
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 120);
  const heading = String(fd.get("heading") ?? "").trim().slice(0, 120) || subject;
  const body = String(fd.get("body") ?? "").trim().slice(0, 4000);
  const cta = String(fd.get("cta") ?? "").trim().slice(0, 40) || "Open my dashboard";
  if (!subject || body.length < 10) return { error: "Add a subject and a message." };
  if (fd.get("confirm") !== "yes") return { error: "Tick the confirmation box first." };
  const users = await segmentUsers(seg);
  const key = `bc_${Date.now()}`;
  const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);
  let sent = 0, skipped = 0;
  for (const u of users) {
    const r = await deliver(u, "broadcast", key, subject, {
      preheader: body.slice(0, 90), heading,
      blocks: body.split(/\n\s*\n/).map((p) => ({ type: "p" as const, html: esc(p).replace(/\n/g, "<br>") })),
      cta: { label: cta, url: `${app()}/dashboard` },
    }, { tips: true });
    if ("sent" in r && r.sent) sent++; else skipped++;
  }
  await audit(admin.id, "broadcast", null, `${SEGMENTS[seg]} · "${subject}" · sent ${sent}, skipped ${skipped}`);
  revalidatePath("/admin/emails");
  return { ok: `Sent to ${sent} ${sent === 1 ? "person" : "people"}${skipped ? ` (${skipped} skipped: unsubscribed or failed)` : ""}.` };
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
