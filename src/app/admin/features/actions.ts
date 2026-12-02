"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { FEATURES, setFeature, type Feature } from "@/lib/features";

export async function toggleFeature(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const f = String(fd.get("feature")) as Feature;
  if (!(f in FEATURES)) return;
  const on = fd.get("on") === "1";
  await setFeature(f, on);
  const { db } = await import("@/lib/db");
  const key = `feature:${f}:onAt`;
  if (on) await db.setting.upsert({ where: { key }, update: { value: new Date().toISOString() }, create: { key, value: new Date().toISOString() } });
  else await db.setting.deleteMany({ where: { key } });
  // Optional: a one-time notice in every seller's dashboard.
  if (on && fd.get("tell") === "1") {
    const route = FEATURES[f].routes[0] ?? "/dashboard";
    const users = await db.user.findMany({ where: { suspendedAt: null, links: { some: {} } }, select: { id: true } }); // sellers with a link only
    await db.userNotice.createMany({ data: users.map((u) => ({ userId: u.id, title: `New: ${FEATURES[f].name}`, body: FEATURES[f].desc, ctaLabel: "Take a look", ctaHref: route })) });
  }
  await audit(admin.id, on ? "feature.on" : "feature.off", f, FEATURES[f].name);
  revalidatePath("/", "layout");
}
