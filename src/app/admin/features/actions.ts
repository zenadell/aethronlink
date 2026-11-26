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
  await audit(admin.id, on ? "feature.on" : "feature.off", f, FEATURES[f].name);
  revalidatePath("/", "layout");
}
