"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { cleanCode } from "@/lib/campaigns";
import { RESERVED } from "@/lib/slug";

export async function createCampaign(fd: FormData) {
  const admin = await requireAdmin();
  const code = cleanCode(String(fd.get("code") ?? ""));
  const name = String(fd.get("name") ?? "").trim().slice(0, 80) || code;
  if (!code || RESERVED.has(code)) return;
  const tier = ["pro", "business"].includes(String(fd.get("tier"))) ? String(fd.get("tier")) : "";
  const days = Math.min(90, Math.max(0, Number(fd.get("days")) || 0));
  const cap = Math.min(10000, Math.max(0, Number(fd.get("cap")) || 0));
  const end = String(fd.get("endsAt") ?? "");
  await db.campaign.create({ data: { code, name, tier, days, cap, endsAt: end ? new Date(`${end}T23:59:59+01:00`) : null } }).catch(() => null);
  await audit(admin.id, "campaign.create", code, `${name} · ${tier || "tracking only"} ${days}d · ${cap} spots`);
  revalidatePath("/admin/campaigns");
}

export async function updateCampaign(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const op = String(fd.get("op"));
  if (op === "toggle") {
    const c = await db.campaign.findUnique({ where: { id } });
    if (c) await db.campaign.update({ where: { id }, data: { active: !c.active } });
  } else if (op === "more") {
    await db.campaign.update({ where: { id }, data: { cap: { increment: Math.min(1000, Math.max(1, Number(fd.get("add")) || 20)) } } });
  }
  await audit(admin.id, `campaign.${op}`, id, "");
  revalidatePath("/admin/campaigns");
}
