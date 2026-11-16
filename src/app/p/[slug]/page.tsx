import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrustPage, duration, maskPhone } from "@/lib/trust";
import { formatPhone } from "@/lib/phone";
import { Logo } from "@/components/ui";
import { limitsFor } from "@/lib/plans";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ via?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getTrustPage((await params).slug);
  if (!t) return { title: "Not found" };
  const desc = t.link.bio || `Chat with ${t.link.title} on WhatsApp. Delivery, payment and refund terms up front.`;
  const v = (t.link.previewAt ?? t.link.updatedAt).getTime().toString(36);
  const image = { url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/preview/${t.link.id}?v=${v}`, width: 1200, height: 630, alt: t.link.title };
  const title = t.link.previewTitle || t.link.title;
  return { title: `${t.link.title}${t.link.city ? ` · ${t.link.city}` : ""}`, description: desc, robots: { index: t.link.listing === "approved", follow: true }, alternates: { canonical: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/p/${t.link.slug}` }, openGraph: { title, description: t.link.previewText || desc, images: [image], type: "website" }, twitter: { card: "summary_large_image", images: [image.url] } };
}

function Fact({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">{icon}</span>
      <span className="text-[14.5px] leading-snug text-ink-2">{children}</span>
    </li>
  );
}

const I = (d: string) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

export default async function TrustPage({ params, searchParams }: P) {
  const { slug } = await params;
  const via = ((await searchParams).via ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
  const t = await getTrustPage(slug);
  if (!t) notFound();
  const { link, sales90 } = t;
  const phone = formatPhone(link.useBackup && link.backupPhone ? link.backupPhone : link.primaryPhone);
  const policies = [
    ["Delivery time", link.deliveryTime],
    ["Delivers to", link.deliveryAreas],
    ["Payment", link.paymentMethods],
    ["Refunds & returns", link.refundPolicy],
  ].filter(([, v]) => v.trim());
  const ig = link.instagram.replace(/^@/, ""), tt = link.tiktok.replace(/^@/, "");

  const jsonLd = {
    "@context": "https://schema.org", "@type": "LocalBusiness", name: link.title, description: link.bio || undefined,
    url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/p/${link.slug}`,
    image: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/preview/${link.id}`,
    address: link.city ? { "@type": "PostalAddress", addressLocality: link.city } : undefined,
    sameAs: [ig && `https://instagram.com/${ig}`, tt && `https://tiktok.com/@${tt}`].filter(Boolean),
  };
  return (
    <div className="min-h-dvh bg-canvas pb-32">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {t.hasImage ? (
        <div className="relative h-52 overflow-hidden sm:h-64">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/preview/${link.id}?v=${(link.previewAt ?? link.updatedAt).getTime().toString(36)}`} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-canvas" />
        </div>
      ) : <div className="relative h-44 overflow-hidden bg-gradient-to-br from-[#d8f3e5] via-[#e8f1fb] to-[#f1ecff] sm:h-52" />}
      <main className="mx-auto -mt-16 max-w-lg px-4">
        <section className="glass relative rounded-[28px] p-6 text-center">
          <div className="mx-auto -mt-16 grid h-20 w-20 place-items-center rounded-[24px] border-4 border-white bg-gradient-to-b from-[#16c07a] to-[#0a9f5c] text-3xl font-semibold text-white shadow-[0_12px_30px_-10px_rgba(10,159,92,.6)]">
            {link.title.charAt(0).toUpperCase()}
          </div>
          <h1 className="font-display mt-4 text-[30px] font-semibold leading-tight text-ink">{link.title}</h1>
          {link.city && <p className="mt-1 text-sm text-muted">{link.city}</p>}
          {link.bio && <p className="mx-auto mt-4 max-w-sm whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{link.bio}</p>}
          {(ig || tt) && (
            <div className="mt-5 flex justify-center gap-2">
              {ig && <a href={`https://instagram.com/${encodeURIComponent(ig)}`} target="_blank" rel="noopener nofollow" className="whitespace-nowrap rounded-full border border-line bg-black/[.04] px-3 py-1.5 text-[13px] font-medium text-ink-2 hover:bg-black/[.04]">IG @{ig}</a>}
              {tt && <a href={`https://tiktok.com/@${encodeURIComponent(tt)}`} target="_blank" rel="noopener nofollow" className="whitespace-nowrap rounded-full border border-line bg-black/[.04] px-3 py-1.5 text-[13px] font-medium text-ink-2 hover:bg-black/[.04]">TikTok @{tt}</a>}
            </div>
          )}
        </section>

        <section className="mt-4 panel rounded-[24px] px-5 py-2">
          <h2 className="pt-3 text-[12.5px] font-medium text-muted">What AethronLink can confirm</h2>
          <ul className="divide-y divide-line">
            <Fact icon={I("M12 8v4l2.5 2.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z")}>
              Selling with AethronLink for <b className="text-ink">{duration(link.user.createdAt)}</b>
            </Fact>
            <Fact icon={I("M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2")}>
              Same WhatsApp number for <b className="text-ink">{duration(link.phoneSince)}</b>
              <span className="mt-0.5 block font-mono text-[13px] text-muted">{maskPhone(phone)}</span>
            </Fact>
            {sales90 >= 3 && (
              <Fact icon={I("M5 12.5l4.5 4.5L19 7.5")}>
                <b className="text-ink">{sales90.toLocaleString()} sales</b> recorded in the last 90 days
                <span className="block text-[12.5px] text-muted">Logged by the seller</span>
              </Fact>
            )}
          </ul>
        </section>

        {policies.length > 0 && (
          <section className="mt-4 panel rounded-[24px] p-5">
            <h2 className="text-[12.5px] font-medium text-muted">The seller&apos;s promises</h2>
            <dl className="mt-3 space-y-4">
              {policies.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13px] font-medium text-ink">{k}</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-[14.5px] leading-relaxed text-ink-2">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section className="mt-4 rounded-[24px] border border-line bg-black/[.02] p-5 text-[13.5px] leading-relaxed text-ink-2">
          <p className="font-medium text-ink">Buying safely</p>
          <p className="mt-1">Only pay the number shown above. If someone messages you from a different number claiming to be {link.title}, don&apos;t pay. Agree on the price, delivery date and refund terms in the chat before sending money.</p>
          <Link href={`/p/${link.slug}/report`} className="mt-3 inline-block text-[13px] font-medium text-muted underline underline-offset-4 hover:text-ink">Report a problem with this seller</Link>
        </section>

        {limitsFor(link.user).trustBranding && <Link href="/?src=trustpage" className="mt-8 flex items-center justify-center gap-2 text-[13px] text-muted hover:text-ink">
          <span className="scale-75"><Logo /></span><span>· Get your own free page</span>
        </Link>}
      </main>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-canvas/80 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur">
        <a href={via ? `/${link.slug}/${via}?direct=1` : `/${link.slug}/page`} className="mx-auto flex h-13 max-w-lg items-center justify-center gap-2 rounded-full bg-signal py-3.5 text-[15.5px] font-semibold text-white shadow-[0_10px_40px_-8px_rgba(10,159,92,.6)] transition active:scale-[.98]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
          Chat on WhatsApp
        </a>
      </div>
    </div>
  );
}
