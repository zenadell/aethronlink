import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { featureOn, gate } from "@/lib/features";
import { fmtMoney } from "@/lib/money";
import { FILM_FORMATS, FILM_VOICES, defaultFacts, hasWorkerKey, isFilmFormat } from "@/lib/films";
import { FilmForm, KeepFresh, WorkerKey } from "./form";

export const metadata = { title: "Ad films · Knotfy" };

const STATUS: Record<string, [string, string]> = {
  queued: ["Waiting its turn", "bg-black/[.05] text-muted"],
  working: ["Being made", "bg-[#fff6dd] text-[#8a5a00]"],
  ready: ["Ready", "bg-[#e3f8ec] text-[#0a6b3f]"],
  failed: ["Didn't work", "bg-[#fff1f0] text-[#b42318]"],
};

export default async function FilmsPage({ searchParams }: { searchParams: Promise<{ slug?: string }> }) {
  await gate("films");
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const sp = await searchParams;
  const slug = (sp.slug ?? "").toLowerCase().trim();

  const own = await db.link.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { id: true, slug: true, title: true } });
  // Admins can make a film for any seller page (to test with real shops); sellers only for their own.
  const pick = isAdmin && slug ? await db.link.findUnique({ where: { slug }, select: { id: true } }) : own.find((l) => l.slug === slug) ?? own[0];
  const link = pick ? await db.link.findUnique({
    where: { id: pick.id },
    select: { id: true, slug: true, title: true, city: true, deliveryTime: true, deliveryAreas: true, paymentMethods: true, user: { select: { currency: true } },
      photos: { where: { kind: "photo" }, orderBy: { position: "asc" }, select: { id: true, name: true, price: true } } },
  }) : null;

  const [jobs, live, keyMade] = await Promise.all([
    db.filmJob.findMany({ where: isAdmin ? {} : { userId: user.id }, orderBy: { createdAt: "desc" }, take: 12, select: { id: true, format: true, status: true, error: true, createdAt: true, brief: true } }),
    featureOn("films"),
    isAdmin ? hasWorkerKey() : false,
  ]);
  const active = jobs.some((j) => j.status === "queued" || j.status === "working");

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-24 sm:pb-0">
      <KeepFresh on={active} />
      <section className="rounded-[28px] bg-[#0b1a12] p-6 text-white">
        <p className="text-[11.5px] font-semibold uppercase tracking-[.2em] text-[#7cf0b4]">Ad films</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.02em]">An ad film of your shop</h1>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">Tell us what you want in your own words. We plan it, you check it, and you get a short film with a voice, your prices and your link, ready for Status, TikTok and Reels.</p>
        {isAdmin && !live && <p className="mt-3 rounded-[14px] bg-white/[.08] px-3.5 py-2.5 text-[13px] text-white/80">Admin preview: the <b>films</b> switch is off, so sellers don&apos;t see this page. Films are made by the film maker on Tim&apos;s Mac, so the Mac must be on.{keyMade ? " It has its key: make a new one only if you lose it." : ""}</p>}
        {isAdmin && <WorkerKey has={keyMade} />}
      </section>

      {isAdmin && (
        <form method="get" className="flex gap-2 rounded-[20px] bg-white p-3 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
          <input name="slug" defaultValue={link?.slug ?? ""} placeholder="Any seller's page name, e.g. amakabags" className="min-w-0 flex-1 rounded-[12px] bg-black/[.04] px-3.5 py-2.5 text-[15px] outline-none" />
          <button className="rounded-full bg-black/[.06] px-4 text-[14px] font-semibold">Open</button>
        </form>
      )}
      {!isAdmin && own.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {own.map((l) => <Link key={l.id} href={`/dashboard/films?slug=${l.slug}`} className={`rounded-full px-3.5 py-1.5 text-[13.5px] font-medium ${l.id === link?.id ? "bg-[#0b1a12] text-white" : "bg-black/[.05]"}`}>{l.title}</Link>)}
        </div>
      )}

      {!link ? (
        <p className="rounded-[20px] bg-black/[.035] p-4 text-[14px] text-muted">{isAdmin && slug ? `No page called “${slug}”.` : "Make your page first, then come back for your film."}</p>
      ) : link.photos.length < 2 ? (
        <p className="rounded-[20px] bg-black/[.035] p-4 text-[14px] text-muted">{link.title} needs at least 2 product photos with a name and a price. Add them in <Link href="/dashboard/profile" className="font-semibold underline">Profile</Link>.</p>
      ) : (
        <FilmForm
          key={link.id}
          linkId={link.id}
          products={link.photos.map((p) => ({ id: p.id, name: p.name.trim(), price: p.price != null ? fmtMoney(p.price, link.user.currency) : null }))}
          facts={defaultFacts(link)}
          formats={Object.entries(FILM_FORMATS).map(([id, f]) => ({ id, name: f.name, about: f.about }))}
          voices={Object.entries(FILM_VOICES)}
          mine={own.some((l) => l.id === link.id)}
        />
      )}

      {jobs.length > 0 && (
        <section className="space-y-3">
          <p className="px-1 text-[16px] font-semibold">Your films</p>
          {jobs.map((j) => {
            const b = JSON.parse(j.brief) as { seller?: { name?: string } };
            const [label, tone] = STATUS[j.status] ?? STATUS.queued;
            return (
              <div key={j.id} className="rounded-[20px] bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0"><p className="truncate text-[14.5px] font-semibold">{b.seller?.name} · {isFilmFormat(j.format) ? FILM_FORMATS[j.format].name : j.format}</p><p className="text-[12.5px] text-muted">{j.createdAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p></div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${tone}`}>{label}</span>
                </div>
                {j.status === "ready" && (
                  <div className="mt-3 flex flex-col items-start gap-2.5">
                    <video src={`/api/films/${j.id}`} controls playsInline preload="metadata" className="aspect-[9/16] w-full max-w-[260px] rounded-[16px] bg-black" />
                    <a href={`/api/films/${j.id}?download=1`} className="rounded-full bg-[#0b1a12] px-4 py-2 text-[13.5px] font-semibold text-white">Download</a>
                  </div>
                )}
                {(j.status === "queued" || j.status === "working") && <p className="mt-2 text-[13px] text-muted">Usually 5 to 10 minutes. You can leave this page; the film waits here for you.</p>}
                {j.status === "failed" && <p className="mt-2 text-[13px] text-[#b42318]">{j.error || "Something went wrong. Try again in a moment."}</p>}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
