"use client";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { draftBroadcast, sendBroadcast, type AdminState } from "@/app/admin/actions";
import { DESTINATIONS, PICTURES, PLACEHOLDERS, PRESETS, SEGMENTS } from "@/lib/admin/segments";
import { renderEmail } from "@/lib/mail/template";

const field = "w-full rounded-[14px] bg-white px-4 text-[14.5px] shadow-[0_0_0_1px_rgba(0,0,0,.1)] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)]";

export function Composer({ counts, preset }: { counts: Record<string, number>; preset?: keyof typeof PRESETS }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(sendBroadcast, undefined);
  const [segment, setSegment] = useState("all");
  const [brief, setBrief] = useState("");
  const [subject, setSubject] = useState("");
  const [heading, setHeading] = useState("");
  const [body, setBody] = useState("");
  const [cta, setCta] = useState("Open my dashboard");
  const [href, setHref] = useState("/dashboard");
  const [popup, setPopup] = useState(true);
  const [image, setImage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  // Preview with a sample seller so {first} and {link} read naturally.
  const sample = (t: string) => t.replaceAll("{first}", "Chioma").replaceAll("{business}", "Chioma's Closet").replaceAll("{link}", "knotfy.com/chiomascloset");
  const loadPreset = (k: keyof typeof PRESETS) => { const p = PRESETS[k]; setSegment(p.segment); setSubject(p.subject); setHeading(p.heading); setBody(p.body); setCta(p.cta); setHref(p.href); setImage(p.image); };
  const [drafting, start] = useTransition();
  useEffect(() => { if (!preset || !PRESETS[preset]) return; loadPreset(preset); setTimeout(() => document.getElementById("compose")?.scrollIntoView({ behavior: "smooth", block: "start" }), 300); }, [preset]); // eslint-disable-line react-hooks/exhaustive-deps
  const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);
  const html = useMemo(() => renderEmail({ preheader: sample(body).slice(0, 90), heading: sample(heading || subject || "Your heading"), blocks: [...(image ? [{ type: "image" as const, src: image, alt: "" }] : []), ...sample(body || "Your message…").split(/\n\s*\n/).map((p) => ({ type: "p" as const, html: esc(p).replace(/\n/g, "<br>") })), ...(body.includes("{link}") ? [{ type: "big" as const, label: "Your Knotfy link (copy this)", value: "knotfy.com/chiomascloset" }] : [])], cta: { label: cta || "Open my dashboard", url: "#" }, unsubscribeUrl: "#" }), [body, heading, subject, cta, image]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_520px]">
      <form id="compose" action={action} className="glass-card scroll-mt-24 space-y-4 rounded-[26px] p-5 sm:p-6">
        <div>
          <p className="mb-2 text-[13px] font-medium text-ink-2">Send to</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(SEGMENTS).map(([k, l]) => <button type="button" key={k} onClick={() => setSegment(k)} className={`rounded-full px-3.5 py-1.5 text-[13px] ${segment === k ? "bg-ink text-white" : "bg-white text-ink-2 shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>{l} <span className="opacity-60">{counts[k] ?? 0}</span></button>)}
          </div>
          <input type="hidden" name="segment" value={segment} />
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium text-ink-2">Ready-made</p>
          <div className="flex flex-wrap gap-2">{(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((k) => <button type="button" key={k} onClick={() => loadPreset(k)} className="rounded-full bg-brand-soft px-3.5 py-1.5 text-[13px] font-medium text-brand-ink">{PRESETS[k].label}</button>)}</div>
        </div>
        <div className="rounded-[18px] bg-gradient-to-b from-[#f6f4ff] to-white p-4 shadow-[0_0_0_1px_rgba(123,97,255,.14)]">
          <label htmlFor="brief" className="mb-1.5 block text-[13px] font-medium text-ink-2">Tell AI what to say</label>
          <div className="flex gap-2">
            <input id="brief" value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Announce Explore: sellers can now be listed by city, free on Pro" className={`${field} h-11`} />
            <button type="button" disabled={drafting || !brief} onClick={() => { const fd = new FormData(); fd.set("brief", brief); fd.set("segment", segment); start(async () => { const d = await draftBroadcast(fd); setSubject(d.subject); setHeading(d.heading); setBody(d.body); setCta(d.cta); }); }} className="h-11 shrink-0 rounded-full bg-gradient-to-b from-[#9c87ff] to-[#6a4dff] px-4 text-[13.5px] font-semibold text-white disabled:opacity-50">{drafting ? "Writing…" : "Draft it"}</button>
          </div>
        </div>
        <div><label htmlFor="s" className="mb-1.5 block text-[13px] font-medium text-ink-2">Subject</label><input id="s" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={`${field} h-11`} /></div>
        <div><label htmlFor="h" className="mb-1.5 block text-[13px] font-medium text-ink-2">Heading</label><input id="h" name="heading" value={heading} onChange={(e) => setHeading(e.target.value)} className={`${field} h-11`} /></div>
        <div><label htmlFor="b" className="mb-1.5 block text-[13px] font-medium text-ink-2">Message (blank line = new paragraph)</label><textarea id="b" name="body" rows={8} value={body} onChange={(e) => setBody(e.target.value)} className={`${field} resize-none py-3`} />
          <p className="mt-1.5 text-[12px] text-muted">Personal for each person: {Object.entries(PLACEHOLDERS).map(([k, v], i) => <span key={k}>{i ? " · " : ""}<code className="rounded bg-black/[.05] px-1">{k}</code> {v}</span>)}. The preview shows a sample seller.</p></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label htmlFor="c" className="mb-1.5 block text-[13px] font-medium text-ink-2">Button</label><input id="c" name="cta" value={cta} onChange={(e) => setCta(e.target.value)} className={`${field} h-11`} /></div>
          <div><label htmlFor="hr" className="mb-1.5 block text-[13px] font-medium text-ink-2">Button opens</label>
            <select id="hr" name="href" value={href} onChange={(e) => setHref(e.target.value)} className={`${field} h-11`}>{Object.entries(DESTINATIONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <div><label htmlFor="pic" className="mb-1.5 block text-[13px] font-medium text-ink-2">Picture (top of the pop-up and the email)</label>
          <select id="pic" name="image" value={image} onChange={(e) => setImage(e.target.value)} className={`${field} h-11`}>{Object.entries(PICTURES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <label className="flex items-center gap-2 text-[13.5px] text-ink-2"><input type="checkbox" name="popup" value="1" checked={popup} onChange={(e) => setPopup(e.target.checked)} className="h-4 w-4 accent-[#0a9f5c]" /> Also show it as a pop-up in their dashboard (once)</label>
        <label className="flex items-center gap-2 text-[13.5px] text-ink-2"><input type="checkbox" name="confirm" value="yes" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="h-4 w-4 accent-[#0a9f5c]" /> Send to {counts[segment] ?? 0} people in “{SEGMENTS[segment as keyof typeof SEGMENTS]}”. People who unsubscribed are skipped.</label>
        {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="rounded-[16px] bg-[#e3f9ee] px-4 py-3 text-[14px] font-medium text-[#05663a]">✓ {state.ok}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <button name="mode" value="test" disabled={pending} className="h-12 flex-1 rounded-full bg-white text-[15px] font-semibold text-ink shadow-[0_0_0_1px_rgba(0,0,0,.12)] disabled:opacity-60">{pending ? "Working…" : "Send me a test"}</button>
          <button name="mode" value="send" disabled={pending || !confirmed} className="h-12 flex-1 rounded-full bg-ink text-[15px] font-semibold text-white disabled:bg-black/[.12] disabled:text-black/45">{pending ? "Sending…" : confirmed ? `Send to ${counts[segment] ?? 0} people` : "Tick the box above to send"}</button>
        </div>
        <p className="text-center text-[12px] text-muted">&ldquo;Send me a test&rdquo; sends this exact email to you only{popup ? " and puts the pop-up in your own dashboard" : ""}, filled in with your name and link.</p>
      </form>
      <div>
        <p className="mb-2 text-[13px] font-medium text-muted">Preview</p>
        <iframe title="Email preview" srcDoc={html} className="h-[720px] w-full rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.06)]" />
      </div>
    </div>
  );
}
