import { getUserId } from "@/lib/auth";
import { signaturePreview } from "@/lib/posters/signature";

export const runtime = "nodejs";

/** A sample of a Signature design with the signed-in seller's name, logo and photo (for the design picker). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUserId();
  if (!uid) return new Response("Not found", { status: 404 });
  return (await signaturePreview(uid, (await params).id)) ?? new Response("Not found", { status: 404 });
}
