"use server";
import { headers } from "next/headers";
import { db } from "@/lib/db";

export type ReportState = { ok?: boolean; error?: string } | undefined;
const REASONS = ["Paid but never received", "Item not as described", "Impersonating another seller", "Abusive or threatening", "Other"];
const recent = new Map<string, number[]>();

export async function submitReport(_: ReportState, fd: FormData): Promise<ReportState> {
  // Basic per-IP throttle: 3 reports per hour.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 36e5);
  if (hits.length >= 3) return { error: "Too many reports from this device. Try again later." };
  recent.set(ip, [...hits, now]);

  const link = await db.link.findUnique({ where: { slug: String(fd.get("slug") ?? "") } });
  const reason = String(fd.get("reason") ?? "");
  if (!link || !REASONS.includes(reason)) return { error: "Choose what went wrong" };
  await db.report.create({
    data: {
      linkId: link.id, reason,
      details: String(fd.get("details") ?? "").trim().slice(0, 1000),
      contact: String(fd.get("contact") ?? "").trim().slice(0, 120),
    },
  });
  return { ok: true };
}
