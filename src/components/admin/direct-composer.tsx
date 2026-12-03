"use client";
import { useActionState, useMemo, useState, useTransition } from "react";
import { draftDirectEmail, sendDirectEmail, type DirectState } from "@/app/admin/emails/actions";
import { renderEmail } from "@/lib/mail/template";

type Sig = { name: string; title: string };
const field = "w-full rounded-[14px] bg-white px-4 text-[14.5px] shadow-[0_0_0_1px_rgba(0,0,0,.1)] outline-none focus:shadow-[0_0_0_1.5px_var(--brand)]";
const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);

/** Write (or have the AI draft) one email to one person, see exactly how it will look, then send. */
export function DirectComposer({ prefillTo = "", sigs, sender }: { prefillTo?: string; sigs: { team: Sig; founder: Sig }; sender: string }) {
  const [state, action, pending] = useActionState<DirectState, FormData>(sendDirectEmail, undefined);
  const [to, setTo] = useState(prefillTo);
  const [theirs, setTheirs] = useState("");
  const [brief, setBrief] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [as, setAs] = useState<"team" | "founder">("team");
  const [drafting, start] = useTransition();
  const html = useMemo(() => renderEmail({
    preheader: body.slice(0, 110), heading: "",
    blocks: (body || "Your message…").split(/\n\s*\n/).map((p) => ({ type: "p" as const, html: esc(p.trim()).replace(/\n/g, "<br>") })),
    signoff: sigs[as],
  }), [body, as, sigs]);
  const draft = () => {
    const fd = new FormData(); fd.set("to", to); fd.set("brief", brief); fd.set("theirs", theirs); fd.set("as", as);
    start(async () => { const d = await draftDirectEmail(fd); setSubject(d.subject); setBody(d.body); });
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_520px]">
      <form id="write" action={action} className="glass-card scroll-mt-20 space-y-4 rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Email one person</h2>
          <span className="text-[12.5px] text-muted">From {sender} · replies come back to hello@knotfy.com</span>
        </div>
        <p className="-mt-2 rounded-[14px] bg-[#f3f6f4] px-3.5 py-2.5 text-[13px] text-ink-2">For one email address (a reply to a seller, a personal note). To email <b>all your sellers</b>, use <a href="#announce" className="font-semibold text-[#0a9f5c] underline underline-offset-2">Email everyone (Announcements)</a> further down.</p>
        <div><label htmlFor="dc-to" className="mb-1.5 block text-[13px] font-medium text-ink-2">To</label><input id="dc-to" name="to" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="seller@example.com" className={`${field} h-11`} /></div>
        <div>
          <label htmlFor="dc-theirs" className="mb-1.5 block text-[13px] font-medium text-ink-2">Replying to? <span className="font-normal text-muted">Paste their email (optional)</span></label>
          <textarea id="dc-theirs" rows={3} value={theirs} onChange={(e) => setTheirs(e.target.value)} placeholder="Paste the message you're answering, so the AI understands it" className={`${field} resize-none py-3`} />
        </div>
        <div className="rounded-[18px] bg-gradient-to-b from-[#f4f7f5] to-white p-4 shadow-[0_0_0_1px_rgba(10,159,92,.14)]">
          <label htmlFor="dc-brief" className="mb-1.5 block text-[13px] font-medium text-ink-2">Tell the AI what to say</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="dc-brief" value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Thank her, say the refund is done and will show in 3 days" className={`${field} h-11`} />
            <button type="button" disabled={drafting || (!brief && !theirs)} onClick={draft} className="h-11 shrink-0 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white disabled:opacity-40">{drafting ? "Writing…" : body ? "Redraft" : "Draft it"}</button>
          </div>
          <p className="mt-1.5 text-[12px] text-muted">The AI knows who the recipient is on Knotfy (plan, links). It never sends anything: you check and send.</p>
        </div>
        <div><label htmlFor="dc-s" className="mb-1.5 block text-[13px] font-medium text-ink-2">Subject</label><input id="dc-s" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={`${field} h-11`} /></div>
        <div><label htmlFor="dc-b" className="mb-1.5 block text-[13px] font-medium text-ink-2">Message <span className="font-normal text-muted">(blank line = new paragraph)</span></label><textarea id="dc-b" name="body" rows={10} value={body} onChange={(e) => setBody(e.target.value)} className={`${field} resize-y py-3`} /></div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink-2">Sign as</p>
          <div className="inline-flex rounded-full bg-black/[.05] p-1">
            {(["team", "founder"] as const).map((k) => <button type="button" key={k} onClick={() => setAs(k)} className={`rounded-full px-4 py-1.5 text-[13px] ${as === k ? "bg-white font-medium shadow-sm" : "text-muted"}`}>{sigs[k].name} · {sigs[k].title}</button>)}
          </div>
          <input type="hidden" name="as" value={as} />
        </div>
        <label className="flex items-start gap-2 text-[13.5px] text-ink-2"><input type="checkbox" name="confirm" value="yes" className="mt-0.5 h-4 w-4 accent-[#0a9f5c]" /> Send this email to {to || "this address"}.</label>
        {state?.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
        {state?.ok && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-ink">{state.ok}</p>}
        <button disabled={pending} className="h-12 w-full rounded-full bg-brand text-[15px] font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Send email"}</button>
      </form>
      <div>
        <p className="mb-2 text-[13px] font-medium text-muted">Exactly what they&apos;ll see{subject ? <>: <b className="text-ink">{subject}</b></> : ""}</p>
        <iframe title="Email preview" srcDoc={html} className="h-[720px] w-full rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.06)]" />
      </div>
    </div>
  );
}
