"use client";
import { useActionState, useState } from "react";
import { sendOutreach } from "./actions";
import type { Recipient } from "@/lib/outreach";

const ago = (iso: string) => { const h = (Date.now() - new Date(iso).getTime()) / 36e5; return h < 1 ? "just now" : h < 24 ? `${Math.floor(h)}h ago` : `${Math.floor(h / 24)}d ago`; };

export function OutreachForm({ audience, people, subject, body, showcase, adminEmail }: { audience: string; people: Recipient[]; subject: string; body: string; showcase: string; adminEmail: string }) {
  const [state, action, pending] = useActionState(sendOutreach, undefined);
  // Anyone emailed in the last 2 days starts unticked, so nobody gets two in a row by accident.
  const [on, setOn] = useState(() => new Set(people.filter((p) => !p.last || Date.now() - new Date(p.last).getTime() > 2 * 864e5).map((p) => p.email)));
  const toggle = (e: string) => setOn((s) => { const n = new Set(s); if (n.has(e)) n.delete(e); else n.add(e); return n; });
  const input = "w-full rounded-[12px] bg-black/[.04] px-3 py-2.5 text-[14px] outline-none focus:bg-black/[.06]";
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="audience" value={audience} />
      <section className="rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        <div className="flex items-baseline justify-between">
          <p className="text-[15px] font-semibold">{people.length} {people.length === 1 ? "person" : "people"}</p>
          <button type="button" onClick={() => setOn(on.size ? new Set() : new Set(people.map((p) => p.email)))} className="text-[12.5px] font-medium text-brand">{on.size ? "Untick all" : "Tick all"}</button>
        </div>
        <ul className="mt-3 max-h-[320px] divide-y divide-black/[.05] overflow-y-auto">
          {people.map((p) => (
            <li key={p.email}>
              <label className="flex items-center gap-3 py-2.5 text-[13.5px]">
                <input type="checkbox" name="to" value={p.email} checked={on.has(p.email)} onChange={() => toggle(p.email)} className="accent-[var(--brand)]" />
                <span className="min-w-0 flex-1 truncate"><b className="font-medium">{p.first}</b> · {p.email}{p.handle ? <span className="text-brand"> · knotfy.com/{p.handle}</span> : null}</span>
                {p.last && <span className="shrink-0 text-[11.5px] text-muted">emailed {ago(p.last)}</span>}
              </label>
            </li>
          ))}
          {!people.length && <li className="py-6 text-center text-[13px] text-muted">Nobody in this group right now.</li>}
        </ul>
      </section>
      <section className="space-y-3 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        <label className="block text-[12.5px] text-muted">Subject<input name="subject" defaultValue={subject} className={`${input} mt-1`} /></label>
        <label className="block text-[12.5px] text-muted">Example pages to show (up to 4 knotfy.com names, comma-separated; leave empty for none)<input name="showcase" defaultValue={showcase} placeholder="uckayle, hubwithcyndy" className={`${input} mt-1`} /></label>
        <label className="block text-[12.5px] text-muted">Message<textarea name="body" defaultValue={body} rows={13} className={`${input} mt-1 leading-relaxed`} /></label>
        <p className="text-[12px] leading-relaxed text-muted">Fills in for each person: <code>{"{first}"}</code> first name · <code>{"{name}"}</code> their reserved knotfy.com/name · <code>{"{name_line}"}</code> a sentence about their reserved name (blank if none) · <code>{"{signup}"}</code> sign-up link with their name · <code>{"{dashboard}"}</code> create-page link · <code>{"{showcase}"}</code> where the example page pictures go (added at the end if missing). Sent as a plain email from “Tim at Knotfy”; replies go to hello@knotfy.com. Up to 90 per send (free email limit is 100 a day).</p>
        {state?.ok && <p className="rounded-[12px] bg-brand-soft px-3 py-2 text-[13.5px] text-brand-ink">{state.ok}</p>}
        {state?.error && <p className="rounded-[12px] bg-warn-soft px-3 py-2 text-[13.5px] text-warn">{state.error}</p>}
        <div className="flex flex-wrap items-center gap-2 rounded-[16px] bg-black/[.03] p-2.5">
          <input name="testEmail" type="email" defaultValue={adminEmail} placeholder="you@example.com" className="h-10 min-w-0 flex-1 rounded-[12px] bg-white px-3 text-[14px] outline-none shadow-[0_0_0_1px_rgba(0,0,0,.08)]" />
          <button name="mode" value="test" disabled={pending} className="h-10 shrink-0 rounded-full bg-white px-4 text-[13.5px] font-semibold text-ink shadow-[0_0_0_1px_rgba(0,0,0,.12)] disabled:opacity-50">{pending ? "Sending…" : "Send me a test"}</button>
          <p className="w-full px-1 text-[11.5px] text-muted">Sends one copy to this address, filled in exactly as the first ticked person will get it, marked [Test].</p>
        </div>
        <button name="mode" value="send" disabled={pending || !on.size} className="h-11 w-full rounded-full bg-ink text-[14px] font-semibold text-white disabled:opacity-50">{pending ? "Sending…" : `Send to ${on.size} ${on.size === 1 ? "person" : "people"}`}</button>
      </section>
    </form>
  );
}
