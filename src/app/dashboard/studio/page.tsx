import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOverview } from "@/lib/stats";
import { aiQuota } from "@/lib/ai";
import { Studio } from "@/components/ai/studio";
import { creditBalance, POSTER_PACKS } from "@/lib/posters/credits";
import { featureOn } from "@/lib/features";
import { premiumOn } from "@/lib/posters/premium";
import { hasProPosters } from "@/lib/plans";
import { UrlSheet } from "@/components/status-sheet";

export const metadata = { title: "Your agent · Knotfy" };
const DAYS = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
const BLOCKS = ["midnight", "3am", "6am", "9am", "noon", "3pm", "6pm", "9pm"];

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ channel?: string; tab?: string; followup?: string; credits?: string; as?: string }> }) {
  await (await import("@/lib/features")).gate("assistant");
  const user = await requireUser();
  const sp = await searchParams;
  const [links, o, q, credits, postersLive] = await Promise.all([
    db.link.findMany({ where: { userId: user.id }, include: { channels: true, photos: { select: { id: true, kind: true }, orderBy: { position: "asc" } } }, orderBy: { createdAt: "asc" } }),
    getOverview(user.id, 30),
    aiQuota(user),
    creditBalance(user),
    featureOn("posters"),
  ]);
  // The upgrade pop-up's example pair (Admin → Posters → Showcase).
  const sc = await db.showcase.findFirst({ where: { published: true }, select: { proImageId: true, starterImageId: true } });
  const showcase = sc ? { pro: `/api/poster-ai/${sc.proImageId}`, starter: `/api/poster-ai/${sc.starterImageId}` } : null;
  // Switched off in admin: sellers see "coming soon"; admins keep using it to test.
  // Admins can add ?as=seller to see exactly what sellers see while it's off.
  const sellerView = user.role === "admin" && sp.as === "seller";
  const postersOn = postersLive || (user.role === "admin" && !sellerView);
  const photosByLink = Object.fromEntries(links.map((l) => [l.id, { photos: l.photos.filter((p) => p.kind === "photo").map((p) => p.id), logo: l.photos.find((p) => p.kind === "logo")?.id ?? null }]));
  const host = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/^https?:\/\//, "");
  const many = links.length > 1;
  const channels = links.flatMap((l) => l.channels.filter((c) => c.key !== "page").map((c) => {
    const row = o.channels.find((r) => r.id === c.id);
    return { value: `${l.id}:${c.id}`, label: `${many ? l.title + " · " : ""}${c.name}`, key: c.key, url: `${host}/${l.slug}/${c.key}`, perChat: row && row.handoffs ? row.revenue / row.handoffs : 0 };
  }));
  let peak = { d: 0, b: 0, n: 0 };
  o.heat.forEach((row, d) => row.forEach((n, b) => { if (n > peak.n) peak = { d, b, n }; }));
  const best = [...channels].sort((a, b) => b.perChat - a.perChat)[0];
  const initial = channels.find((c) => c.value.endsWith(`:${sp.channel}`))?.value ?? best?.value ?? channels[0]?.value ?? "";

  return (
    <>
    {sp.credits === "paid" && <UrlSheet param="credits" keepParam state="success" title="Credits added" body={<>You now have <b className="font-semibold text-ink">{credits.left} poster credits</b>. Packs never expire.</>} actions={[{ label: "Start designing", primary: true }]} />}
    <Studio
      channels={channels}
      initialChannel={initial}
      initialTab={sp.tab === "reply" ? "reply" : sp.tab === "work" ? "work" : sp.tab === "poster" || sellerView ? "poster" : "post"}
      photosByLink={photosByLink}
      hasTemplates={postersOn /* Signature designs are always available */}
      posterCredits={{ left: credits.left, allowance: credits.allowance, packs: POSTER_PACKS.map((p) => ({ ...p })), justPaid: sp.credits === "paid", adminPreview: !postersLive && user.role === "admin" && !sellerView, comingSoon: !postersOn, sellerView, premium: await premiumOn(), pro: user.role === "admin" ? !sellerView : hasProPosters(user), showcase }}
      followup={sp.followup === "1"}
      bestTime={peak.n >= 5 ? `${DAYS[peak.d]} around ${BLOCKS[peak.b]}` : null}
      bestChannel={best && best.perChat > 0 ? best.label : null}
      quota={{ left: q.left, limit: q.limit, on: q.on }}
      hasTrust={links.some((l) => l.trustEnabled)}
      trustHref={links[0] ? `/dashboard/links/${links[0].id}#trust` : "/dashboard/links"}
    />
    </>
  );
}
