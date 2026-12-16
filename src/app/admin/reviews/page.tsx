import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { setBuyerReviewStatus, setReviewStatus } from "../actions";
import { Stars } from "@/components/marketing/reviews";
import { MIN_REVIEWS_TO_SHOW } from "@/lib/reviews";

export const metadata = { title: "Reviews · Admin" };

export default async function ReviewsAdmin() {
  await requireAdmin();
  const rows = await db.review.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 200, include: { user: { select: { email: true } } } });
  const approved = rows.filter((r) => r.status === "approved").length;
  // Buyer reviews on seller pages: reported ones first, then the newest.
  const buyer = await db.buyerReview.findMany({ orderBy: [{ status: "desc" }, { createdAt: "desc" }], take: 100 });
  const pages = await db.link.findMany({ where: { id: { in: [...new Set(buyer.map((b) => b.linkId))] } }, select: { id: true, title: true, slug: true } });
  const pageOf = (id: string) => pages.find((p) => p.id === id);
  const reported = buyer.filter((b) => b.status === "reported").length;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.03em]">Reviews</h1>
        <p className="mt-1 text-[14px] text-muted">Sellers&apos; reviews of Knotfy. Only approved ones appear on the website, and the section shows once there are {MIN_REVIEWS_TO_SHOW}. Approved now: {approved}.</p>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-[18px] bg-white px-5 py-10 text-center text-[14px] text-muted shadow-[0_0_0_1px_rgba(0,0,0,.06)]">No reviews yet. Sellers are asked inside the app after a few days of use.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-[18px] bg-white p-5 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><Stars value={r.rating} /><span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${r.status === "approved" ? "bg-[#e3f9ee] text-[#05663a]" : r.status === "hidden" ? "bg-black/[.06] text-muted" : "bg-[#fff4d6] text-[#8a5a00]"}`}>{r.status}</span></div>
                <span className="text-[12px] text-muted">{r.createdAt.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })} · {r.user.email}</span>
              </div>
              <p className="mt-3 text-[15px] leading-relaxed text-ink">&ldquo;{r.quote}&rdquo;</p>
              <p className="mt-2 text-[13px] text-muted">{r.name}{r.business ? ` · ${r.business}` : ""}{r.city ? `, ${r.city}` : ""}</p>
              <div className="mt-3 flex gap-2">
                {(["approved", "hidden"] as const).filter((s) => s !== r.status).map((s) => (
                  <form key={s} action={setReviewStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={s} />
                    <button className={`h-8 rounded-full px-3.5 text-[12.5px] font-semibold ${s === "approved" ? "bg-[#00c46a] text-[#06140c]" : "bg-black/[.05] text-ink-2"}`}>{s === "approved" ? "Approve" : "Hide"}</button>
                  </form>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="pt-6">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Buyer reviews on seller pages</h2>
        <p className="mt-1 text-[14px] text-muted">Buyers review sellers from a link the seller sends after a sale. They go live at once; sellers can only report them. Hide any that are fake, abusive or contain contact details. If a buyer reviewed the wrong business by mistake, tap “Let them rewrite it”, then send them the review link again. Reported now: {reported}.</p>
      </div>
      {buyer.length === 0 ? (
        <p className="rounded-[18px] bg-white px-5 py-8 text-center text-[14px] text-muted shadow-[0_0_0_1px_rgba(0,0,0,.06)]">No buyer reviews yet.</p>
      ) : (
        <ul className="space-y-3">
          {buyer.map((r) => (
            <li key={r.id} className="rounded-[18px] bg-white p-5 shadow-[0_0_0_1px_rgba(0,0,0,.06)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><Stars value={r.rating} /><span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${r.status === "live" ? "bg-[#e3f9ee] text-[#05663a]" : r.status === "hidden" || r.status === "redo" ? "bg-black/[.06] text-muted" : "bg-[#fff4d6] text-[#8a5a00]"}`}>{r.status === "redo" ? "taken down, can rewrite" : r.status === "reported" && r.reason === "mistake" ? "reported: posted by mistake" : r.status}</span>{r.editedAt && <span className="text-[11.5px] text-muted">edited</span>}</div>
                <span className="text-[12px] text-muted">{r.createdAt.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })} · <a href={`/p/${pageOf(r.linkId)?.slug}#reviews`} target="_blank" rel="noreferrer" className="underline">{pageOf(r.linkId)?.title ?? "page"}</a></span>
              </div>
              <p className="mt-3 text-[15px] leading-relaxed text-ink">&ldquo;{r.text}&rdquo;</p>
              {r.original && <p className="mt-2 rounded-[12px] bg-black/[.03] px-3 py-2 text-[13px] text-muted">First version ({r.original.split("|")[0]}★): &ldquo;{r.original.slice(r.original.indexOf("|") + 1)}&rdquo;</p>}
              <p className="mt-2 text-[13px] text-muted">{r.name}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={setBuyerReviewStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={r.status === "hidden" || r.status === "redo" ? "live" : "hidden"} />
                  <button className={`h-8 rounded-full px-3.5 text-[12.5px] font-semibold ${r.status === "hidden" || r.status === "redo" ? "bg-[#00c46a] text-[#06140c]" : "bg-black/[.05] text-ink-2"}`}>{r.status === "hidden" || r.status === "redo" ? "Show again" : "Hide"}</button>
                </form>
                {r.status !== "redo" && <form action={setBuyerReviewStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="redo" /><button className="h-8 rounded-full bg-black/[.05] px-3.5 text-[12.5px] font-semibold text-ink-2">Let them rewrite it</button></form>}
                {r.status === "reported" && <form action={setBuyerReviewStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="live" /><button className="h-8 rounded-full bg-black/[.05] px-3.5 text-[12.5px] font-semibold text-ink-2">Keep (not fake)</button></form>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
