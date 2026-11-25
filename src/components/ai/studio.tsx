"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { aiReply, aiWritePost } from "@/app/dashboard/ai-actions";
import { ChannelIcon } from "../channel-icon";
import { CopyButton } from "../copy";
import { inputCls, Label } from "../ui";
import { fileToDataUrl } from "./image";
import { PosterTab, type PosterCredits } from "../posters/studio-poster";
import { MyWork } from "./my-work";

type Ch = { value: string; label: string; key: string; url: string; perChat: number };
type PostR = Awaited<ReturnType<typeof aiWritePost>>;
type ReplyR = Awaited<ReturnType<typeof aiReply>>;
const TONES = [["friendly", "Friendly"], ["premium", "Premium"], ["pidgin", "Pidgin"], ["urgent", "Flash sale"]] as const;
const FOLLOWUP = "Hi! You asked about our items earlier this week. Are you still interested? I can hold one for you.";

const Spark = ({ className = "" }) => <svg className={className} width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>;

function GenButton({ busy, disabled, children }: { busy: boolean; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={busy || disabled}
      className="relative inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-gradient-to-b from-[#1d1d1f] to-[#000] text-[15px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.15)] transition active:scale-[.98] disabled:opacity-50">
      <span className="absolute inset-0 bg-[conic-gradient(from_180deg_at_50%_50%,#16c07a33,#7b61ff33,#0a84ff33,#16c07a33)] opacity-80" />
      <Spark className={`relative ${busy ? "animate-spin" : ""}`} /><span className="relative">{busy ? "Writing…" : children}</span>
    </button>
  );
}

function Shimmer({ lines = 3 }: { lines?: number }) {
  return (
    <div className="glass-card space-y-2.5 rounded-[22px] p-5">
      {Array.from({ length: lines }, (_, i) => <div key={i} className="h-3 animate-pulse rounded-full bg-gradient-to-r from-[#e6f6ee] via-[#efeaff] to-[#e3efff]" style={{ width: `${92 - i * 14}%` }} />)}
    </div>
  );
}

export function Studio(p: { channels: Ch[]; initialChannel: string; initialTab: "post" | "reply" | "poster" | "work"; photosByLink: Record<string, { photos: string[]; logo: string | null }>; hasTemplates: boolean; posterCredits: PosterCredits; followup: boolean; bestTime: string | null; bestChannel: string | null; quota: { left: number; limit: number; on: boolean }; hasTrust: boolean; trustHref: string }) {
  const [tab, setTab] = useState<"post" | "reply" | "poster" | "work">(p.initialTab);
  const [left, setLeft] = useState(p.quota.left);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="rise">
          <p className="flex items-center gap-1.5 text-[14px] font-medium text-violet"><Spark /> Your Knotfy Agent</p>
          <h1 className="font-display mt-1.5 text-[34px] font-semibold leading-none sm:text-[42px]">Posts that sell. Replies that close.</h1>
          <p className="mt-3 max-w-xl text-[14.5px] text-ink-2">Every caption carries the right tracked link, so you&apos;ll see exactly which one made money.</p>
        </div>
        {p.quota.on && p.quota.limit > 0 && <div className="rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-muted shadow-[0_0_0_1px_rgba(0,0,0,.05)]"><span className="tabular text-ink">{left}</span> of {p.quota.limit} AI actions left this month</div>}
      </div>

      {/* Phones: four short labels share the full width; wider screens: the full labels in a compact pill. */}
      <div className="lg flex w-full rounded-full p-1 sm:inline-flex sm:w-auto">
        {([["post", "Write a post", "Post"], ["poster", "Make a poster", "Poster"], ["reply", "Answer a buyer", "Reply"], ["work", "My work", "My work"]] as const).map(([k, l, short]) => (
          <button key={k} onClick={() => setTab(k)} aria-label={l} className={`relative min-w-0 flex-1 whitespace-nowrap rounded-full px-2 py-2 text-[13.5px] transition sm:flex-none sm:px-5 sm:text-[14px] ${tab === k ? "bg-white font-medium text-ink shadow-[0_1px_3px_rgba(0,0,0,.1)]" : "text-ink-2 hover:text-ink"}`}><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{l}</span></button>
        ))}
      </div>

      {tab === "work" ? <MyWork onGo={setTab} /> : tab === "post" ? <PostTab {...p} onUsed={setLeft} /> : tab === "poster" ? <PosterTab channels={p.channels} initialChannel={p.initialChannel} photosByLink={p.photosByLink} hasTemplates={p.hasTemplates} credits={p.posterCredits} onUsed={setLeft} /> : <ReplyTab followup={p.followup} hasTrust={p.hasTrust} trustHref={p.trustHref} onUsed={setLeft} />}
    </div>
  );
}

function ToneRow({ tone, setTone }: { tone: string; setTone: (t: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {TONES.map(([k, l]) => (
        <button type="button" key={k} onClick={() => setTone(k)}
          className={`rounded-full px-3.5 py-1.5 text-[13px] transition ${tone === k ? "bg-ink font-medium text-white" : "bg-white text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.08)] hover:text-ink"}`}>{l}</button>
      ))}
    </div>
  );
}

function PostTab({ channels, initialChannel, bestTime, bestChannel, onUsed }: { channels: Ch[]; initialChannel: string; bestTime: string | null; bestChannel: string | null; onUsed: (n: number) => void }) {
  const [channel, setChannel] = useState(initialChannel);
  const [tone, setTone] = useState("friendly");
  const [image, setImage] = useState<string | null>(null);
  const [r, setR] = useState<PostR | null>(null);
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const ch = channels.find((c) => c.value === channel);

  const submit = (fd: FormData) => {
    fd.set("channel", channel); fd.set("tone", tone);
    if (image) fd.set("image", image);
    start(async () => { const out = await aiWritePost(fd); setR(out); if (out.ok && out.left !== null) onUsed(out.left); });
  };

  if (!channels.length) return <div className="glass-card rounded-[26px] p-10 text-center"><p className="font-medium">Add a channel first</p><p className="mt-1 text-sm text-muted">Posts are written with a tracked link for the place you&apos;ll post them.</p><Link href="/dashboard/links" className="mt-4 inline-block text-sm font-medium text-brand">Go to links →</Link></div>;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[400px_1fr]">
      <form action={submit} className="glass-card h-fit space-y-5 rounded-[26px] p-5 sm:p-6">
        <div>
          <Label>Where will you post it?</Label>
          <div className="grid grid-cols-2 gap-2">
            {channels.slice(0, 8).map((c) => (
              <button type="button" key={c.value} onClick={() => setChannel(c.value)}
                className={`flex items-center gap-2.5 rounded-2xl p-2.5 text-left text-[13px] transition ${channel === c.value ? "bg-white font-medium text-ink shadow-[0_0_0_1.5px_var(--brand),0_4px_14px_-6px_rgba(10,159,92,.4)]" : "bg-white/60 text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.06)] hover:bg-white"}`}>
                <ChannelIcon k={c.key} size={28} /><span className="line-clamp-2 min-w-0 leading-tight">{c.label}</span>
              </button>
            ))}
          </div>
          {ch && <p className="mt-2 truncate font-mono text-[11.5px] text-muted">Link: {ch.url}</p>}
        </div>
        <div>
          <Label htmlFor="product">What are you selling?</Label>
          <textarea id="product" name="product" rows={3} placeholder="Brown leather tote, fits a 15-inch laptop, handmade in Lagos" className={`${inputCls} h-auto resize-none py-3`} />
        </div>
        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <div><Label htmlFor="price" hint="optional">Price</Label><input id="price" name="price" placeholder="₦25,000" className={inputCls} /></div>
          <div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await fileToDataUrl(f, 1200)); }} />
            {image ? (
              <button type="button" onClick={() => setImage(null)} className="relative block h-12 w-12 overflow-hidden rounded-[14px] shadow-[0_0_0_1px_rgba(0,0,0,.1)]" aria-label="Remove photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt="Product" className="h-full w-full object-cover" />
              </button>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex h-12 items-center gap-1.5 rounded-[14px] bg-white px-3.5 text-[13px] font-medium text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.1)]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v14H4zM4 16l4.5-4.5L13 16M13 14l2.5-2.5L20 16" /></svg>Photo
              </button>
            )}
          </div>
        </div>
        <div><Label>Tone</Label><ToneRow tone={tone} setTone={setTone} /></div>
        <GenButton busy={busy}>Write 3 posts</GenButton>
        {(bestTime || bestChannel) && (
          <div className="space-y-1.5 rounded-2xl bg-[#eef5ff] p-3.5 text-[12.5px] text-ink-2 shadow-[0_0_0_1px_rgba(10,132,255,.12)]">
            <p className="font-medium text-[#0a6fd6]">From your data</p>
            {bestChannel && <p>Best money per chat: <b className="text-ink">{bestChannel}</b></p>}
            {bestTime && <p>Your buyers message most on <b className="text-ink">{bestTime}</b>. Post just before.</p>}
          </div>
        )}
      </form>

      <div className="space-y-4">
        {busy ? <><Shimmer lines={5} /><Shimmer lines={4} /><Shimmer lines={4} /></> : !r ? (
          <div className="glass-card grid min-h-[380px] place-items-center rounded-[26px] p-10 text-center">
            <div>
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-[#9c87ff] to-[#6a4dff] text-white shadow-[0_14px_30px_-12px_rgba(106,77,255,.7)]"><Spark className="scale-150" /></div>
              <p className="mt-4 font-display text-[19px] font-semibold">Three angles, one tap</p>
              <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-muted">Describe the product or add a photo. You&apos;ll get three captions, a Status version and hashtags, each ending in your tracked link.</p>
            </div>
          </div>
        ) : !r.ok ? (
          <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">{r.error} {r.upgrade && <Link href="/dashboard/billing" className="font-medium underline">Upgrade</Link>}</p>
        ) : (
          <>
            {r.note && <p className="rounded-xl bg-warn-soft px-3 py-2 text-[12.5px] text-warn">{r.note} <Link href="/dashboard/billing" className="font-medium underline">Upgrade</Link></p>}
            {r.data.variants.map((v, i) => (
              <div key={i} className={`glass-card slide-in rounded-[22px] p-5`} style={{ animationDelay: `${i * 90}ms` }}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[#f1edff] px-2.5 py-1 text-[12px] font-medium text-[#5a3fe0]">{v.hook}</span>
                  <CopyButton text={`${v.caption}\n\n${r.data.hashtags.join(" ")}`} />
                </div>
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{v.caption}</p>
              </div>
            ))}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="glass-card rounded-[22px] p-5">
                <div className="mb-3 flex items-center justify-between"><span className="flex items-center gap-2 text-[13px] font-medium text-ink"><ChannelIcon k="status" size={24} /> WhatsApp Status</span><CopyButton text={r.data.status} /></div>
                <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-ink-2">{r.data.status}</p>
              </div>
              <div className="glass-card rounded-[22px] p-5">
                <div className="mb-3 flex items-center justify-between"><span className="text-[13px] font-medium text-ink">Hashtags</span><CopyButton text={r.data.hashtags.join(" ")} /></div>
                <div className="flex flex-wrap gap-1.5">{r.data.hashtags.map((h) => <span key={h} className="rounded-full bg-[#eef5ff] px-2.5 py-1 text-[12.5px] text-[#0a6fd6]">{h}</span>)}</div>
              </div>
            </div>
            <p className="text-center text-[12px] text-faint">{r.data.by === "ai" ? "Written by AI from your product and business details. Check prices before posting." : "Quick templates. Switch on AI for posts written around your product."}</p>
          </>
        )}
      </div>
    </div>
  );
}

function ReplyTab({ followup, hasTrust, trustHref, onUsed }: { followup: boolean; hasTrust: boolean; trustHref: string; onUsed: (n: number) => void }) {
  const [tone, setTone] = useState("friendly");
  const [r, setR] = useState<ReplyR | null>(null);
  const [busy, start] = useTransition();
  const submit = (fd: FormData) => { fd.set("tone", tone); start(async () => { const out = await aiReply(fd); setR(out); if (out.ok && out.left !== null) onUsed(out.left); }); };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[400px_1fr]">
      <form action={submit} className="glass-card h-fit space-y-5 rounded-[26px] p-5 sm:p-6">
        <div>
          <Label htmlFor="message">{followup ? "What do you want to follow up about?" : "What did the buyer ask?"}</Label>
          <textarea id="message" name="message" rows={5} defaultValue={followup ? FOLLOWUP : ""} placeholder={"Do you deliver to Abuja? How much is the brown one and can I pay on delivery?"} className={`${inputCls} h-auto resize-none py-3`} />
        </div>
        <div><Label>Tone</Label><ToneRow tone={tone} setTone={setTone} /></div>
        <GenButton busy={busy}>Draft my reply</GenButton>
        {!hasTrust && <p className="rounded-2xl bg-warn-soft p-3.5 text-[12.5px] text-warn">Replies use your delivery, payment and refund details. <Link href={trustHref} className="font-medium underline">Add them to your trust page</Link> for better answers.</p>}
      </form>

      <div>
        {busy ? <Shimmer lines={4} /> : !r ? (
          <div className="glass-card grid min-h-[300px] place-items-center rounded-[26px] p-10 text-center">
            <div>
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-[#2fd486] to-[#0a9f5c] text-white shadow-[0_14px_30px_-12px_rgba(10,159,92,.7)]"><Spark className="scale-150" /></div>
              <p className="mt-4 font-display text-[19px] font-semibold">Answer in seconds, from your real policies</p>
              <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-muted">It never makes up prices or delivery times, and it always ends with a question that moves the buyer to pay.</p>
            </div>
          </div>
        ) : !r.ok ? (
          <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">{r.error} {r.upgrade && <Link href="/dashboard/billing" className="font-medium underline">Upgrade</Link>}</p>
        ) : (
          <div className="glass-card slide-in rounded-[26px] p-5 sm:p-6">
            <div className="rounded-[22px] bg-[#efeae2] p-4 sm:p-5">
              <div className="ml-auto max-w-[88%] rounded-[18px] rounded-br-[6px] bg-[#d9fdd3] px-4 py-3 shadow-[0_1px_1px_rgba(0,0,0,.08)]">
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{r.data.reply}</p>
                <p className="mt-1 text-right text-[11px] text-[#667781]">now ✓✓</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-faint">{r.data.by === "ai" ? "Drafted by AI from your business details" : "Quick draft"}</p>
              <CopyButton text={r.data.reply} label="Copy reply" />
            </div>
            {r.data.missing && <p className="mt-3 rounded-xl bg-[#eef5ff] px-3 py-2 text-[12.5px] text-[#0a6fd6]">Tip: {r.data.missing}</p>}
            {r.note && <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-[12.5px] text-warn">{r.note}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
