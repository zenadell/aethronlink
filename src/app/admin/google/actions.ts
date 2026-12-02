"use server";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";

/** The founder pressed "Request indexing" in Search Console: tell the seller to search their name tomorrow. */
export async function markIndexed(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const r = await db.indexRequest.findUnique({ where: { id } });
  if (!r || r.status === "done") return;
  const claimed = await db.indexRequest.updateMany({ where: { id, status: "pending" }, data: { status: "done", doneAt: new Date() } });
  if (!claimed.count) return;
  const [u, link] = await Promise.all([
    db.user.findUnique({ where: { id: r.userId }, select: { id: true, email: true } }),
    db.link.findUnique({ where: { id: r.linkId }, select: { title: true, city: true } }),
  ]);
  if (u && link) {
    const q = [link.title, link.city.split(",")[0]?.trim()].filter(Boolean).join(" ");
    await db.userNotice.create({ data: { userId: u.id, title: `${link.title} has been sent to Google`, body: `Google usually shows new pages within a day or two. Tomorrow, search "${q}" on Google and look for your Knotfy page.`, ctaLabel: "", ctaHref: "" } });
    const { sendEmail } = await import("@/lib/email");
    const { renderEmail, esc } = await import("@/lib/mail/template");
    await sendEmail({
      to: u.email,
      subject: `${link.title} has been sent to Google`,
      html: renderEmail({
        preheader: "Search your business name tomorrow.",
        heading: "You've been sent to Google",
        blocks: [
          { type: "p", html: `We've asked Google to add your page. It usually shows up within a day or two.` },
          { type: "big", label: "Tomorrow, search on Google", value: q },
          { type: "p", html: `Look for <b>${esc(link.title)} – Knotfy</b>. If it isn't there yet, give it another day; Google decides the exact timing.` },
        ],
        cta: { label: "Open Google", url: `https://www.google.com/search?q=${encodeURIComponent(q)}` },
      }),
    }).catch(() => null);
  }
  await audit(admin.id, "google.indexed", r.userId, r.url);
  revalidatePath("/admin/google");
}

/** Also offer "Put me on Google" to paying Pro/Business sellers (off: only given plans and campaign offers). */
export async function toggleFastPaid() {
  const admin = await requireAdmin();
  const key = "google:fast:paid";
  const cur = await db.setting.findUnique({ where: { key } });
  const on = cur?.value !== "on";
  await db.setting.upsert({ where: { key }, create: { key, value: on ? "on" : "off" }, update: { value: on ? "on" : "off" } });
  await audit(admin.id, "google.fast_paid", null, on ? "on" : "off");
  revalidatePath("/admin/google");
}
