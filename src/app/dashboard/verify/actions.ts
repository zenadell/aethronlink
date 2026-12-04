"use server";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { featureFor } from "@/lib/features";
import { eligibility } from "@/lib/verify";

const ID_TYPES = ["nin", "passport", "drivers", "voters"];

/** Shrinks an uploaded picture to a private JPEG (max 1600px) so nothing else in the file is kept. */
async function picture(f: FormDataEntryValue | null): Promise<Buffer | null> {
  if (!(f instanceof File) || !f.size) return null;
  if (f.size > 12 * 1024 * 1024) throw new Error("big");
  return sharp(Buffer.from(await f.arrayBuffer())).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
}

export async function applyForBadge(_: unknown, fd: FormData): Promise<{ ok?: string; error?: string }> {
  const user = await requireUser();
  if (!(await featureFor("verification", user))) return { error: "Verification isn't open yet." };
  if (user.verifiedAt) return { ok: "You're already verified." };
  if (await db.verificationRequest.findFirst({ where: { userId: user.id, status: "pending" } })) return { ok: "We're already checking your request." };
  const el = await eligibility(user.id);
  if (!el.ok) return { error: "You don't meet every requirement yet. See the checklist above." };
  const legalName = String(fd.get("legalName") ?? "").trim().slice(0, 80);
  const idType = String(fd.get("idType") ?? "");
  const idNumber = String(fd.get("idNumber") ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
  if (legalName.length < 4) return { error: "Write your full name exactly as it is on your ID." };
  if (!ID_TYPES.includes(idType)) return { error: "Choose the kind of ID." };
  let idImage: Buffer | null, selfie: Buffer | null, proof: Buffer | null;
  try { [idImage, selfie, proof] = await Promise.all([picture(fd.get("idImage")), picture(fd.get("selfie")), picture(fd.get("proof"))]); }
  catch { return { error: "One of the pictures is too big or isn't a photo. Use a clear photo under 12 MB." }; }
  if (!idImage) return { error: "Add a clear photo of your ID." };
  if (!selfie) return { error: "Add a selfie holding your ID next to your face." };
  await db.verificationRequest.create({ data: { userId: user.id, legalName, idType, idNumber, idImage: new Uint8Array(idImage), selfie: new Uint8Array(selfie), proof: proof ? new Uint8Array(proof) : null, note: String(fd.get("note") ?? "").slice(0, 300), checks: JSON.stringify(el.checks) } });
  revalidatePath("/dashboard/verify");
  return { ok: "Sent. We'll check it within 2 working days and email you." };
}
