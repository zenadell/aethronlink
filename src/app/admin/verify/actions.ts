"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";

const back = (id?: string) => { revalidatePath("/admin/verify"); if (id) revalidatePath(`/admin/users/${id}`); };

/** Admin → Users: give or take the verified badge directly (no form), e.g. for the team. */
export async function setVerified(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), on = fd.get("on") === "1";
  await db.user.update({ where: { id }, data: on ? { verifiedAt: new Date(), verifiedHow: "admin" } : { verifiedAt: null, verifiedHow: "" } });
  await audit(admin.id, on ? "verify.grant" : "verify.remove", id, "");
  back(id);
}

/** Admin → Users: liquid light on their page even without Pro or Business. */
export async function setLiquidGrant(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), on = fd.get("on") === "1";
  await db.user.update({ where: { id }, data: { liquidGrant: on } });
  await audit(admin.id, on ? "liquid.grant" : "liquid.remove", id, "");
  back(id);
}

/** Admin → Verification: approve or reject a request. The ID and selfie pictures are deleted either way. */
export async function decideRequest(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id")), approve = fd.get("approve") === "1";
  const note = String(fd.get("note") ?? "").slice(0, 300);
  const r = await db.verificationRequest.findUnique({ where: { id }, select: { userId: true, status: true } });
  if (!r || r.status !== "pending") return;
  await db.verificationRequest.update({ where: { id }, data: { status: approve ? "approved" : "rejected", reviewNote: note, decidedAt: new Date(), idImage: null, selfie: null, proof: null } });
  if (approve) await db.user.update({ where: { id: r.userId }, data: { verifiedAt: new Date(), verifiedHow: "review" } });
  await audit(admin.id, approve ? "verify.approve" : "verify.reject", r.userId, note);
  back(r.userId);
}
