"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { emailLaunch, removeWaitlist, saveLaunch, setTester } from "@/app/admin/launch/actions";
import { inputCls } from "../ui";

export function LaunchSettings({ on, at, perk, defaultPerk }: { on: boolean; at: string; perk: string; defaultPerk: string }) {
  const router = useRouter();
  const [mode, setMode] = useState(on);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  return (
    <form className="grid gap-3" action={(fd) => start(async () => { fd.set("on", mode ? "1" : "0"); const r = await saveLaunch(fd); setMsg(r.ok ? { ok: true, text: mode ? "Coming soon is on. The website now shows the launch page." : "Knotfy is open to everyone." } : { ok: false, text: r.error }); router.refresh(); })}>
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#f6f6f3] p-4">
        <div><p className="text-[14.5px] font-semibold">Coming soon</p><p className="text-[12.5px] text-muted">On: the website shows the launch page, sign-up is closed except for testers.</p></div>
        <button type="button" onClick={() => setMode(!mode)} aria-label="Coming soon on or off" className={`relative h-7 w-12 shrink-0 rounded-full transition ${mode ? "bg-brand" : "bg-black/15"}`}><span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${mode ? "left-[22px]" : "left-0.5"}`} /></button>
      </div>
      <label className="text-[12px] text-muted">Launch date and time (Lagos time). Knotfy opens by itself at this moment. Leave empty for no countdown.
        <input type="datetime-local" name="at" defaultValue={at} className={`${inputCls} mt-1`} />
      </label>
      <label className="text-[12px] text-muted">Line under the form (what people get for joining early)
        <input name="perk" defaultValue={perk} placeholder={defaultPerk} maxLength={160} className={`${inputCls} mt-1`} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy} className="h-11 rounded-full bg-ink px-5 text-[14px] font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
        <a href="/launch" target="_blank" className="text-[13.5px] font-medium text-brand">Preview the launch page ↗</a>
        <span className="text-[13px] text-muted">Emails:</span>
        {([["joined", "1 · Welcome"], ["name", "Name reserved"], ["reminder", "2 · Hours to go"], ["live", "3 · We're live"], ["tester", "Tester invite"]] as const).map(([k, l]) => <a key={k} href={`/api/admin/waitlist-email?kind=${k}`} target="_blank" className="text-[13px] font-medium text-brand">{l} ↗</a>)}
        {msg && <span className={`text-[13px] ${msg.ok ? "text-brand" : "text-warn"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}

export function AddTester() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await setTester(email, true); setMsg(r.ok ? { ok: true, text: `Invite sent to ${email}.` } : { ok: false, text: r.error }); if (r.ok) setEmail(""); router.refresh(); }); }}>
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="friend@email.com" aria-label="Tester's email" className={`${inputCls} min-w-0 flex-1`} />
      <button disabled={busy || !email} className="h-11 shrink-0 rounded-full bg-ink px-4 text-[14px] font-semibold text-white disabled:opacity-40">{busy ? "…" : "Invite tester"}</button>
      {msg && <p className={`basis-full text-[12.5px] ${msg.ok ? "text-brand" : "text-warn"}`}>{msg.text}</p>}
    </form>
  );
}

export function RowActions({ id, email, tester }: { id: string; email: string; tester: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button type="button" disabled={busy} onClick={() => start(async () => { await setTester(email, !tester); router.refresh(); })} className={`h-8 rounded-full px-3 text-[12.5px] font-medium ${tester ? "bg-black/[.05] text-ink" : "bg-brand-soft text-brand"}`}>{tester ? "Remove tester" : "Make tester"}</button>
      <button type="button" disabled={busy} onClick={() => { if (confirm(`Remove ${email} from the list?`)) start(async () => { await removeWaitlist(id); router.refresh(); }); }} className="h-8 rounded-full px-2 text-[12.5px] text-danger">Remove</button>
    </span>
  );
}

export function EmailLaunch({ left }: { left: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy || left === 0} onClick={() => { if (confirm(`Email "We're live" to the next ${Math.min(40, left)} people on the list?`)) start(async () => { const r = await emailLaunch(); setMsg(`Sent ${r.sent}. ${r.left ? `${r.left} still to email: press again.` : "Everyone has been emailed."}`); router.refresh(); }); }} className="h-11 rounded-full bg-brand px-5 text-[14px] font-semibold text-white disabled:opacity-40">{busy ? "Sending…" : `Send "we're live" now (${left})`}</button>
      {msg && <span className="text-[13px] text-muted">{msg}</span>}
    </div>
  );
}
