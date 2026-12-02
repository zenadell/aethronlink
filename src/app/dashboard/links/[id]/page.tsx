import { GuideSpot } from "@/components/guide-spot";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatPhone } from "@/lib/phone";
import { fmtMoney } from "@/lib/money";
import { CHANNEL_PRESETS } from "@/lib/channels";
import { Badge, Card, btn } from "@/components/ui";
import { CopyButton } from "@/components/copy";
import { AddChannelForm, SettingsForm } from "@/components/link-detail";
import { readSocials } from "@/lib/socials";
import { IconShield } from "@/components/icons";
import { UrlSheet } from "@/components/status-sheet";
import { deleteChannel, deleteLink, setBackup, setLanding, setStatus } from "../../actions";
import { PreviewEditor } from "@/components/preview-editor";
import { Avatar } from "@/components/avatar";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const l = await db.link.findUnique({ where: { id: (await params).id }, select: { title: true } });
  return { title: `${l?.title ?? "Link"} · Knotfy` };
}

const WHERE: Record<string, string> = {
  "": "Use anywhere else: business cards, DMs, your email signature",
  ig: "Put this in your Instagram bio",
  status: "Add this to your WhatsApp Status posts",
  tt: "Put this in your TikTok bio",
  fb: "Use this on your Facebook page and posts",
  x: "Put this in your X bio and posts",
  qr: "Print the QR code on flyers, packaging and receipts",
  web: "Use this for the chat button on your website",
  ads: "Use this as the link in your paid ads",
  ad: "Used by your Boost ads",
  explore: "Used by your Knotfy Explore listing",
};
const whereTo = (k: string) => WHERE[k] ?? "Use this wherever you post it";

export default async function LinkPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const created = (await searchParams).created;
  const link = await db.link.findFirst({ where: { id, userId: user.id }, include: { channels: { orderBy: { createdAt: "asc" } } } });
  if (!link) notFound();

  const since = new Date(Date.now() - 30 * 864e5);
  const [hand, sales, withImage, media] = await Promise.all([
    db.handoff.groupBy({ by: ["channelId"], where: { linkId: link.id, occurredAt: { gte: since }, isBot: false }, _count: true }),
    db.sale.groupBy({ by: ["channelId"], where: { linkId: link.id, createdAt: { gte: since } }, _sum: { amount: true }, _count: true }),
    db.link.count({ where: { id: link.id, previewImage: { not: null } } }),
    db.linkPhoto.findMany({ where: { linkId: link.id }, select: { id: true, kind: true }, orderBy: { position: "asc" } }),
  ]);
  const logoId = media.find((m) => m.kind === "logo")?.id ?? null;
  const photoCount = media.filter((m) => m.kind === "photo").length;
  const socialCount = readSocials(link.socials, { instagram: link.instagram, tiktok: link.tiktok }).length;
  const stat = (cid: string | null) => ({
    h: hand.find((x) => x.channelId === cid)?._count ?? 0,
    r: sales.find((x) => x.channelId === cid)?._sum.amount ?? 0,
  });

  const base = process.env.NEXT_PUBLIC_APP_URL!;
  const rows = [{ id: null as string | null, key: "", name: "Direct link", prefix: "D", landing: link.landing }, ...link.channels.filter((c) => c.key !== "page")];
  const unused = CHANNEL_PRESETS.filter((p) => !link.channels.some((c) => c.key === p.key));
  const active = link.status === "active";

  return (
    <div className="space-y-6">
      <Suspense><GuideSpot /></Suspense>
      {created && <UrlSheet param="created" keepParam state="success" title="Your link is live!" body={<>Buyers can now reach you at <b className="break-all font-semibold text-ink">{base.replace(/^https?:\/\//, "")}/{link.slug}</b></>} actions={[{ label: "Close" }, { label: "View live", href: `/${link.slug}`, external: true, primary: true }]} />}
      {created && (
        <div className="rise relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#e6f6ee] to-white p-6 shadow-[0_0_0_1px_rgba(10,159,92,.12)] sm:p-7">
          <p className="relative text-[13px] font-semibold text-brand">Your link is live</p>
          <p className="relative mt-2 break-all text-[22px] leading-tight tracking-[-0.03em] text-ink font-semibold sm:text-[34px]">{base.replace(/^https?:\/\//, "")}/{link.slug}</p>
          <p className="mt-2 max-w-xl relative text-sm text-ink-2">Here&apos;s the trick: don&apos;t share one link everywhere. Put the <b className="text-ink">Instagram</b> link in your IG bio and the <b className="text-ink">Status</b> link on your WhatsApp Status. Then you&apos;ll see which one makes money.</p>
          {withImage === 0 && (
            <a href="#preview" className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[14px] font-medium text-white transition hover:bg-black">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v14H4zM4 16l4.5-4.5L13 16M13 14l2.5-2.5L20 16" /></svg>
              Next: add your product photo, so your link shows it on Status
            </a>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-gradient text-[32px] font-semibold leading-tight sm:text-[40px]">{link.title}</h1>
            {active ? <Badge tone="brand">● Active</Badge> : <Badge tone="warn">Paused</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted">Sends buyers to <b className="font-medium text-ink-2">{formatPhone(link.useBackup && link.backupPhone ? link.backupPhone : link.primaryPhone)}</b>{link.useBackup && " (backup)"}</p>
        </div>
        <div className="flex gap-2">
          <a href={`/${link.slug}`} target="_blank" className={btn("secondary", "md")}>Test link ↗</a>
          <form action={setStatus}><input type="hidden" name="id" value={link.id} /><button className={btn("secondary", "md")}>{active ? "Pause" : "Resume"}</button></form>
        </div>
      </div>

      <Link href={`/dashboard/profile?link=${link.id}`} id="profile" className="flex items-center gap-3.5 rounded-[20px] bg-white p-3.5 pr-4 shadow-[0_0_0_1px_rgba(17,24,20,.07),0_1px_2px_rgba(17,24,20,.04)] transition hover:shadow-[0_0_0_1px_rgba(17,24,20,.14)]">
        <Avatar name={link.title} src={logoId ? `/api/photo/${logoId}` : null} size={48} />
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-medium text-ink">Profile page</span>
          <span className="block truncate text-[12.5px] text-muted">{photoCount} photo{photoCount === 1 ? "" : "s"} · {socialCount} social{socialCount === 1 ? "" : "s"}{link.bio ? " · bio" : ""}</span>
        </span>
        <span className="rounded-full bg-black/[.04] px-3 py-1.5 text-[12.5px] font-medium text-ink-2">Edit</span>
      </Link>

      <Card id="channels" className="overflow-hidden">
        <div className="p-5 pb-4 sm:px-6">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">A link for each place you post</h2>
          <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-muted">All of these open the same place: your profile or your WhatsApp. They don&apos;t lead to your Instagram or Facebook page. The only difference is a label, so Knotfy can tell you <b className="font-medium text-ink-2">where each buyer found you</b>.</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[14px] bg-[#fafaf8] px-3.5 py-2.5 text-[12.5px] text-ink-2 shadow-[inset_0_0_0_1px_rgba(0,0,0,.05)]">
            <span>Example:</span><code className="font-mono text-ink">/{link.slug}/ig</code><span>in your Instagram bio</span><span className="text-muted">→</span><span>a buyer taps it</span><span className="text-muted">→</span><span>their chat arrives tagged <code className="font-mono text-ink">IG-</code>, and the sale counts for Instagram.</span>
          </div>
        </div>
        <ul className="divide-y divide-line border-t border-line">
          {rows.map((c) => {
            const url = `${base}/${link.slug}${c.key ? `/${c.key}` : ""}`;
            const s = stat(c.id);
            const q = `/api/qr?link=${link.id}${c.key ? `&ch=${c.key}` : ""}`;
            return (
              // Phones: QR + details side by side, numbers and buttons on their own line below. Wider screens: one row.
              <li key={c.id ?? "direct"} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 px-5 py-4 md:flex md:items-center">
                <a href={`${q}&fmt=png&dl=1`} title="Download QR (PNG)" className="shrink-0 rounded-xl bg-white p-1.5 shadow-[0_0_24px_-8px_rgba(10,159,92,.5)] transition hover:scale-105">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={q} alt={`QR code for ${c.name}`} width={52} height={52} />
                </a>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">{c.name} <code className="rounded bg-sunken px-1.5 font-mono text-[11px] text-muted">{c.prefix}-</code></p>
                  <p className="text-[12.5px] text-muted">{whereTo(c.key)}</p>
                  <p className="mt-0.5 truncate font-mono text-[13px] text-ink-2">{url.replace(/^https?:\/\//, "")}</p>
                  <p className="mt-2 text-[11.5px] text-muted">When tapped, open</p>
                  <form action={setLanding} className="mt-1 inline-flex items-center gap-0.5 rounded-full bg-black/[.05] p-0.5 text-[12px]">
                    <input type="hidden" name="linkId" value={link.id} />
                    {c.id && <input type="hidden" name="channelId" value={c.id} />}
                    {([["page", "Profile"], ["direct", "WhatsApp chat"]] as const).map(([v, l]) => (
                      <button key={v} name="landing" value={v} className={`whitespace-nowrap rounded-full px-2.5 py-1 transition ${c.landing === v ? "bg-white font-medium text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{l}</button>
                    ))}
                  </form>
                </div>
                <div className="col-span-2 flex items-center gap-4 border-t border-line pt-3 md:col-auto md:border-0 md:pt-0 md:text-right">
                  <div><p className="text-sm font-medium tabular">{s.h}</p><p className="text-[11px] text-muted">chats</p></div>
                  <div className="md:w-16"><p className="text-sm font-medium tabular">{fmtMoney(s.r, user.currency, true)}</p><p className="text-[11px] text-muted">revenue</p></div>
                  <span className="flex-1 md:hidden" />
                  <CopyButton text={url} />
                  <a href={`${q}&fmt=svg&dl=1`} className="hidden text-[12px] text-muted hover:text-ink sm:block">SVG</a>
                  {c.id && (
                    <form action={deleteChannel}><input type="hidden" name="id" value={c.id} /><button aria-label={`Remove ${c.name}`} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger">✕</button></form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-line bg-black/[.015] p-5"><p className="mb-2.5 text-[12.5px] font-medium text-muted">Add a link for another place</p><AddChannelForm linkId={link.id} presets={unused.map(({ key, name }) => ({ key, name }))} /></div>
      </Card>

      <Card id="preview" className="p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="font-display text-lg font-semibold">How your link looks when shared</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">On WhatsApp Status, chats, Instagram and X, your link shows this picture and headline instead of a bare address. A good photo is what makes people stop scrolling and tap.</p>
        </div>
        <PreviewEditor id={link.id} title={link.title} slug={link.slug} host={base.replace(/^https?:\/\//, "")} hasImage={withImage > 0}
          imageUrl={`/api/preview/${link.id}?v=${(link.previewAt ?? link.updatedAt).getTime().toString(36)}`}
          previewTitle={link.previewTitle} previewText={link.previewText} bio={link.bio} />
      </Card>

      <Card className={`p-5 ${link.useBackup ? "!border-warn/40 bg-warn-soft" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-3">
            <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${link.useBackup ? "bg-warn text-white shadow-[0_0_24px_-4px_rgba(246,181,83,.7)]" : "bg-brand-soft text-brand ring-1 ring-inset ring-brand/25"}`}><IconShield /></div>
            <div>
              <h2 className="font-display text-lg font-semibold">Ban switch</h2>
              <p className="max-w-lg text-sm text-muted">
                {!link.backupPhone ? "Add a backup number below. If WhatsApp restricts your main number, one tap reroutes every link and printed QR code."
                  : link.useBackup ? `All buyers are going to your backup ${formatPhone(link.backupPhone)}. Your links and QR codes didn't change.`
                  : `Ready. Backup: ${formatPhone(link.backupPhone)}. Flip this if your main number gets restricted.`}
              </p>
            </div>
          </div>
          {link.backupPhone && (
            <form action={setBackup}>
              <input type="hidden" name="id" value={link.id} /><input type="hidden" name="on" value={link.useBackup ? "0" : "1"} />
              <button className={btn(link.useBackup ? "primary" : "secondary")}>{link.useBackup ? "Back to main number" : "Switch to backup"}</button>
            </form>
          )}
        </div>
      </Card>

      <Card id="settings" className="p-5">
        <h2 className="font-display mb-4 text-lg font-semibold">Settings</h2>
        <SettingsForm link={link} />
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/20 p-5">
        <div><p className="font-medium">Delete this link</p><p className="text-sm text-muted">Printed QR codes will stop working. Pausing is usually better.</p></div>
        <form action={deleteLink}><input type="hidden" name="id" value={link.id} /><button className={btn("secondary", "md", "!text-danger")}>Delete link</button></form>
      </div>
    </div>
  );
}
