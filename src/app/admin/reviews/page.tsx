import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { setReviewStatus } from "../actions";
import { Stars } from "@/components/marketing/reviews";
import { MIN_REVIEWS_TO_SHOW } from "@/lib/reviews";

export const metadata = { title: "Reviews · Admin" };

export default async function ReviewsAdmin() {
  await requireAdmin();
  const rows = await db.review.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 200, include: { user: { select: { email: true } } } });
  const approved = rows.filter((r) => r.status === "approved").length;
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
    </div>
  );
}
