"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { featureFor } from "@/lib/features";
import { FILM_LIMITS, FILM_VOICES, filmBrief, isFilmFormat, newWorkerKey, type FilmVoice } from "@/lib/films";

export async function makeFilm(_: unknown, fd: FormData): Promise<{ ok?: string; error?: string }> {
  const user = await requireUser();
  if (!(await featureFor("films", user))) return { error: "Ad films aren't open yet." };
  const isAdmin = user.role === "admin";
  const link = await db.link.findUnique({ where: { id: String(fd.get("linkId") ?? "") }, select: { id: true, userId: true } });
  if (!link || (link.userId !== user.id && !isAdmin)) return { error: "Choose one of your pages." };
  const format = String(fd.get("format") ?? "");
  if (!isFilmFormat(format)) return { error: "Choose a style for your film." };
  const v = String(fd.get("voice") ?? "warm_female");
  const voice = (v in FILM_VOICES ? v : "warm_female") as FilmVoice;
  const photoIds = [...new Set(fd.getAll("photo").map(String))].slice(0, 4);
  if (photoIds.length < 2) return { error: "Pick 2 to 4 products." };
  const facts = ["fact1", "fact2", "fact3"].map((k) => String(fd.get(k) ?? ""));

  if (!isAdmin) {
    const [active, month] = await Promise.all([
      db.filmJob.count({ where: { userId: user.id, status: { in: ["queued", "working"] } } }),
      db.filmJob.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 30 * 86_400_000) } } }),
    ]);
    if (active >= FILM_LIMITS.active) return { error: "Your last film is still being made. Wait for it to finish first." };
    if (month >= FILM_LIMITS.month) return { error: `You've made ${FILM_LIMITS.month} films in the last 30 days. You can make more soon.` };
  }

  const brief = await filmBrief(link.id, photoIds, facts, voice);
  if (brief.products.length < 2) return { error: "Pick 2 to 4 products that have a name and a price." };
  await db.filmJob.create({ data: { userId: user.id, linkId: link.id, format, brief: JSON.stringify(brief) } });
  revalidatePath("/dashboard/films");
  return { ok: "Your film is in the queue. It usually takes 5 to 10 minutes; this page updates by itself." };
}

/** Admins: a new key for the film worker on the Mac (replaces the old one). */
export async function makeWorkerKey(): Promise<{ key?: string; error?: string }> {
  const user = await requireUser();
  if (user.role !== "admin") return { error: "Only admins can do this." };
  return { key: await newWorkerKey() };
}
