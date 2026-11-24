"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { createLogToken, revokeLogToken } from "@/lib/log-access";

/** Creates the private read-only link to the log (replacing any earlier one). Shown once. */
export async function createLogLink(): Promise<{ url: string; exp: number }> {
  const admin = await requireAdmin();
  const { token, exp } = await createLogToken();
  await audit(admin.id, "logs.link.create", null, "read-only log link");
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://knotfy.com").replace(/\/$/, "");
  revalidatePath("/admin/logs");
  return { url: `${base}/api/logs?format=text&token=${token}`, exp };
}

export async function revokeLogLink() {
  const admin = await requireAdmin();
  await revokeLogToken();
  await audit(admin.id, "logs.link.revoke", null, "");
  revalidatePath("/admin/logs");
}
