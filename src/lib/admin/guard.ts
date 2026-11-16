import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "../db";
import { getUserId } from "../auth";

const envAdmins = () => (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

/** Admins: role "admin", or an email listed in ADMIN_EMAILS (promoted on first visit). */
export async function requireAdmin() {
  const id = await getUserId();
  if (!id) redirect("/login");
  const u = await db.user.findUnique({ where: { id } });
  if (!u) redirect("/login");
  if (u.role !== "admin") {
    if (!envAdmins().includes(u.email)) redirect("/dashboard");
    await db.user.update({ where: { id: u.id }, data: { role: "admin" } });
  }
  return u;
}

export async function audit(adminId: string, action: string, targetId?: string | null, detail = "") {
  await db.adminAudit.create({ data: { adminId, action, targetId: targetId ?? null, detail: detail.slice(0, 500) } });
}

/** True while an admin is viewing the dashboard as another user. */
export async function impersonating() {
  return Boolean((await cookies()).get("al_admin")?.value);
}
