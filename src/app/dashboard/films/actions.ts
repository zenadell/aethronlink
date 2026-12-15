"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { featureFor } from "@/lib/features";
import { aiQuota, chargeAi } from "@/lib/ai";
import { FILM_LIMITS, FILM_VOICES, filmBrief, isFilmFormat, newWorkerKey, type FilmVoice } from "@/lib/films";
import { engineFilm, plainPlan, planFilm, readPlan, type FilmPlan } from "@/lib/film-plan";
import { fmtMoney } from "@/lib/money";

/** The page a film is for: the seller's own, or any page for an admin. */
async function filmLink(id: string) {
  const user = await requireUser();
  if (!(await featureFor("films", user))) return { error: "Ad films aren't open yet." } as const;
  const link = await db.link.findUnique({ where: { id }, select: { id: true, userId: true, title: true, city: true, category: true, categoryLabel: true, user: { select: { currency: true } } } });
  if (!link || (link.userId !== user.id && user.role !== "admin")) return { error: "Choose one of your pages." } as const;
  return { user, link } as const;
}

/** Step 1: the seller's words (or a chosen style) become a plan they can read and change. Nothing is made yet. */
export async function makePlan(input: { linkId: string; photos: string[]; ask: string; style: string; facts: string[] }): Promise<{ plan?: FilmPlan; note?: string; error?: string }> {
  const r = await filmLink(String(input.linkId));
  if ("error" in r) return { error: r.error };
  const { user, link } = r;
  const want = [...new Set((input.photos ?? []).map(String))].slice(0, 4);
  const rows = await db.linkPhoto.findMany({ where: { linkId: link.id, kind: "photo", id: { in: want } }, select: { id: true, name: true, price: true } });
  const products = want.flatMap((id) => { const p = rows.find((x) => x.id === id); return p && p.name.trim() && p.price != null ? [{ id, name: p.name.trim().slice(0, 40), price: fmtMoney(p.price, link.user.currency) }] : []; });
  if (products.length < 2) return { error: "Pick 2 to 4 products that have a name and a price." };
  const ask = String(input.ask ?? "").replace(/\s+/g, " ").trim().slice(0, 600), style = isFilmFormat(String(input.style)) ? (input.style as FilmPlan["style"]) : null;
  if (!ask && !style) return { error: "Tell us what you want the film to say, or let us choose." };
  const i = { shop: link.title.slice(0, 40), city: link.city, category: link.categoryLabel || link.category || "", ask, style, products, facts: (input.facts ?? []).map((f) => String(f).slice(0, 60)).filter(Boolean).slice(0, 3) };
  if (user.role !== "admin" && (await aiQuota(user)).left < 1) return { plan: plainPlan(i), note: "You've used this month's AI help, so this is a simple plan. Change any words you like." };
  const { plan, ai } = await planFilm(i);
  if (!ai) return { plan, note: "Our AI is busy, so this is a simple plan. Change any words you like, or try again in a minute." };
  if (user.role !== "admin") await chargeAi(user.id);
  return { plan };
}

export async function makeFilm(_: unknown, fd: FormData): Promise<{ ok?: string; error?: string }> {
  const r = await filmLink(String(fd.get("linkId") ?? ""));
  if ("error" in r) return { error: r.error };
  const { user, link } = r, isAdmin = user.role === "admin";
  const v = String(fd.get("voice") ?? "warm_female");
  const voice = (v in FILM_VOICES ? v : "warm_female") as FilmVoice;
  const own = await db.linkPhoto.findMany({ where: { linkId: link.id, kind: "photo", name: { not: "" }, price: { not: null } }, select: { id: true } });
  const plan = readPlan(fd.get("plan"), own.map((p) => p.id));
  if (!plan) return { error: "Pick 2 to 4 products that have a name and a price, then plan your film again." };

  if (!isAdmin) {
    const [active, month] = await Promise.all([
      db.filmJob.count({ where: { userId: user.id, status: { in: ["queued", "working"] } } }),
      db.filmJob.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 30 * 86_400_000) } } }),
    ]);
    if (active >= FILM_LIMITS.active) return { error: "Your last film is still being made. Wait for it to finish first." };
    if (month >= FILM_LIMITS.month) return { error: `You've made ${FILM_LIMITS.month} films in the last 30 days. You can make more soon.` };
  }

  const brief = await filmBrief(link.id, plan.products, plan.facts, voice);
  if (brief.products.length < 2) return { error: "Pick 2 to 4 products that have a name and a price." };
  await db.filmJob.create({ data: { userId: user.id, linkId: link.id, format: plan.style, brief: JSON.stringify({ ...brief, ask: String(fd.get("ask") ?? "").slice(0, 600), film: engineFilm(plan, (photo) => brief.products.find((p) => p.photo === photo)?.id) }) } });
  revalidatePath("/dashboard/films");
  return { ok: "Your film is in the queue. It usually takes 5 to 10 minutes; this page updates by itself." };
}

/** Admins: a new key for the film worker on the Mac (replaces the old one). */
export async function makeWorkerKey(): Promise<{ key?: string; error?: string }> {
  const user = await requireUser();
  if (user.role !== "admin") return { error: "Only admins can do this." };
  return { key: await newWorkerKey() };
}
