"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { customAlphabet } from "nanoid";
import { requireUser } from "@/lib/auth";
import { addPack, packById } from "@/lib/posters/credits";
import { featureFor } from "@/lib/features";
import { initialize, mockBilling, paystackConfigured, billingCallbackUrl } from "@/lib/paystack";

const refId = customAlphabet("abcdefghijkmnpqrstuvwxyz23456789", 16);

/** Starts Paystack checkout for a poster credit pack. Credits are added only after Paystack confirms. */
export async function buyPosterPack(fd: FormData) {
  const user = await requireUser();
  const pack = packById(fd.get("pack"));
  if (!pack || !(await featureFor("posters", user))) redirect("/dashboard/studio?tab=poster");
  const reference = `al_posters_${refId()}`;
  if (mockBilling()) redirect(`/dashboard/studio/credits?pack=${pack.id}&ref=${reference}`);
  if (!paystackConfigured()) redirect("/dashboard/studio?tab=poster&credits=error");
  let url = "";
  try {
    url = (await initialize({ email: user.email, amount: pack.price, reference, plan: null, metadata: { kind: "poster_pack", pack: pack.id, userId: user.id }, callbackUrl: await billingCallbackUrl() })).authorization_url;
  } catch (e) {
    console.error(e);
    redirect("/dashboard/studio?tab=poster&credits=error");
  }
  redirect(url);
}

/** Local test checkout only (no Paystack keys, not production). */
export async function mockPayPosterPack(fd: FormData) {
  if (!mockBilling()) redirect("/dashboard/studio?tab=poster");
  const user = await requireUser();
  const pack = packById(fd.get("pack"));
  if (pack) await addPack(user.id, pack.id, String(fd.get("ref")), pack.price);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/studio?tab=poster&credits=paid");
}
