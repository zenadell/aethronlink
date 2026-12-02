"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { FEATURE_DAYS } from "@/lib/featured";

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://knotfy.com").replace(/\/$/, "");

/** Put the seller on the knotfy.com home page for a week, and tell them. */
export async function approveFeatured(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const now = new Date(), endsAt = new Date(now.getTime() + FEATURE_DAYS * 864e5);
  const claimed = await db.featuredRequest.updateMany({ where: { id, status: "pending" }, data: { status: "live", startsAt: now, endsAt } });
  if (!claimed.count) return;
  const r = await db.featuredRequest.findUnique({ where: { id } });
  if (!r) return;
  const [u, link] = await Promise.all([
    db.user.findUnique({ where: { id: r.userId }, select: { id: true, email: true } }),
    db.link.findUnique({ where: { id: r.linkId }, select: { title: true } }),
  ]);
  if (u && link) {
    const until = endsAt.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    await db.userNotice.create({ data: { userId: u.id, title: `${link.title} is on the knotfy.com home page`, body: `Everyone who visits knotfy.com now sees your cover, your products and a tap straight to your page, until ${until}. Share a post today so the extra visitors find fresh photos.`, ctaLabel: "See it", ctaHref: "/" } });
    const { sendEmail } = await import("@/lib/email");
    const { renderEmail, esc } = await import("@/lib/mail/template");
    await sendEmail({
      to: u.email,
      subject: `${link.title} is now featured on knotfy.com`,
      html: renderEmail({
        preheader: `Your page is at the top of knotfy.com until ${until}.`,
        heading: "You're featured on Knotfy",
        blocks: [
          { type: "p", html: `From today, everyone who visits knotfy.com sees <b>${esc(link.title)}</b> right at the top: your cover, your products, and one tap to your page.` },
          { type: "big", label: "Featured until", value: until },
          { type: "p", html: `Tip: add your newest products this week, so the people who tap through see what you're selling right now.` },
        ],
        cta: { label: "See it on knotfy.com", url: appUrl() },
      }),
    }).catch(() => null);
  }
  await audit(admin.id, "featured.approve", r.userId, r.linkId);
  revalidatePath("/admin/featured"); revalidatePath("/");
}

export async function rejectFeatured(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300);
  const claimed = await db.featuredRequest.updateMany({ where: { id, status: "pending" }, data: { status: "rejected" } });
  if (!claimed.count) return;
  const r = await db.featuredRequest.findUnique({ where: { id } });
  if (r) {
    await db.userNotice.create({ data: { userId: r.userId, title: "Your page isn't featured this time", body: reason || "Make your page as strong as it can be (clear photos, prices and a short description), then ask again from Promote.", ctaLabel: "Open Promote", ctaHref: "/dashboard/promote" } });
    await audit(admin.id, "featured.reject", r.userId, reason);
  }
  revalidatePath("/admin/featured");
}

export async function endFeatured(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const claimed = await db.featuredRequest.updateMany({ where: { id, status: "live" }, data: { status: "ended", endsAt: new Date() } });
  if (!claimed.count) return;
  const r = await db.featuredRequest.findUnique({ where: { id } });
  if (r) await audit(admin.id, "featured.end", r.userId, r.linkId);
  revalidatePath("/admin/featured"); revalidatePath("/");
}
