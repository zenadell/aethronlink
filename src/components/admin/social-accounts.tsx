"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { disconnectSocial, saveSocialKeys, setSocialMode } from "@/app/admin/marketing/actions";
import { CopyButton } from "../copy";
import { inputCls } from "../ui";

export type SocialRow = {
  platform: string; name: string; covers: string; idLabel: string; secretLabel: string; where: string; steps: string[]; onConnect: string; callback: string;
  clientId: string; hasSecret: boolean; status: string; accountName: string; lastError: string; expires: string | null;
};

/**
 * Admin → Marketing → Connected accounts. Paste each platform's app keys here (stored encrypted),
 * press Connect, sign in on the platform's own page and press Allow. Then the agent posts by itself.
 */
export function SocialAccounts({ rows, mode, flash }: { rows: SocialRow[]; mode: "ask" | "auto"; flash: { platform: string; ok: boolean; text: string } | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const connected = rows.filter((r) => r.status === "connected").length;
  return (
    <section id="accounts" className="glass-card scroll-mt-28 rounded-[26px] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold">Connected accounts</h2>
          <p className="mt-1 max-w-xl text-[13px] text-muted">Paste each app&apos;s keys, press Connect and sign in on the platform&apos;s own page. Keys and passes are stored encrypted; nobody sees them again, not even here. {connected ? `${connected} connected.` : "Nothing connected yet."}</p>
        </div>
        <div className="inline-flex shrink-0 rounded-full bg-black/[.05] p-1" role="group" aria-label="Posting mode">
          {(["ask", "auto"] as const).map((m) => (
            <button key={m} type="button" disabled={busy} onClick={() => start(async () => { await setSocialMode(m); router.refresh(); })} className={`rounded-full px-3.5 py-1.5 text-[13px] ${mode === m ? "bg-white font-medium shadow-sm" : "text-muted"}`}>{m === "ask" ? "Ask me first" : "Autopilot"}</button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[12.5px] text-ink-2">{mode === "ask" ? "Each morning's post waits until you press “Approve for posting” on it, then goes out at its time." : "Each morning's post goes out by itself at its time. Designer posters still wait for your OK."}</p>
      {flash && <p className={`mt-3 rounded-2xl px-4 py-3 text-[13.5px] ${flash.ok ? "bg-brand-soft text-brand" : "bg-warn-soft text-warn"}`}>{flash.text}</p>}
      <div className="mt-4 grid min-w-0 grid-cols-1 gap-3">
        {rows.map((r) => <Row key={r.platform} r={r} />)}
      </div>
    </section>
  );
}

function Row({ r }: { r: SocialRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [id, setId] = useState(r.clientId);
  const [secret, setSecret] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const dot = r.status === "connected" ? "bg-[#00c46a]" : r.status === "expired" || r.status === "error" ? "bg-[#f5a524]" : "bg-black/20";
  const label = r.status === "connected" ? `Connected as ${r.accountName}` : r.status === "expired" ? "Needs connecting again" : r.status === "error" ? "Couldn't connect" : r.clientId ? "Keys saved, not connected" : "Not set up";
  const save = () => start(async () => { setErr(null); const res = await saveSocialKeys(r.platform, id, secret); if (!res.ok) { setErr(res.error ?? "Couldn't save."); return; } setSecret(""); setOpen(false); router.refresh(); });
  return (
    <div className="min-w-0 rounded-[20px] bg-white p-4 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-semibold">{r.name}</p>
          <p className="truncate text-[12.5px] text-muted">{label}{r.status === "connected" && r.expires ? ` · pass renews by ${r.expires}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {r.clientId && r.hasSecret && <a href={`/api/social/${r.platform}/start`} className={`inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold ${r.status === "connected" ? "bg-black/[.05] text-ink" : "bg-ink text-white"}`}>{r.status === "connected" ? "Reconnect" : "Connect"}</a>}
          <button type="button" onClick={() => setOpen(!open)} className="h-9 rounded-full bg-black/[.05] px-4 text-[13px] font-medium">{open ? "Close" : r.clientId ? "App keys" : "Set up"}</button>
          {r.status === "connected" && <button type="button" disabled={busy} onClick={() => { if (confirm(`Disconnect ${r.name}? Posting there stops until you connect again.`)) start(async () => { await disconnectSocial(r.platform); router.refresh(); }); }} className="h-9 rounded-full px-3 text-[13px] text-danger">Disconnect</button>}
        </div>
      </div>
      {r.clientId && r.hasSecret && r.status !== "connected" && <p className="mt-2 rounded-xl bg-[#eef3ff] px-3 py-2 text-[12.5px] text-[#2949c9]">When you press Connect: {r.onConnect}</p>}
      {(r.status === "error" || r.status === "expired") && r.lastError && <p className="mt-2 rounded-xl bg-warn-soft px-3 py-2 text-[12.5px] text-warn">{r.lastError}</p>}
      {open && (
        <div className="mt-3 grid min-w-0 grid-cols-1 gap-2.5 rounded-2xl bg-[#f6f6f3] p-3.5">
          <p className="text-[12.5px] text-muted">{r.covers}</p>
          <ol className="space-y-1.5 text-[13px] leading-relaxed text-ink-2">
            {r.steps.map((s, i) => <li key={i} className="flex gap-2.5"><span className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-semibold text-white">{i + 1}</span><span className="min-w-0">{s}</span></li>)}
          </ol>
          <div className="text-[12.5px] text-muted">
            In the app&apos;s settings, add this as the redirect / callback address:
            <div className="mt-1 flex items-center gap-2"><code className="min-w-0 flex-1 truncate rounded-lg bg-white px-2.5 py-2 text-[12px] text-ink shadow-[0_0_0_1px_rgba(0,0,0,.06)]">{r.callback}</code><CopyButton text={r.callback} /></div>
          </div>
          <label className="text-[12px] text-muted">{r.idLabel}
            <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" spellCheck={false} className={`${inputCls} mt-1 font-mono text-[13px]`} />
          </label>
          <label className="text-[12px] text-muted">{r.secretLabel}
            <input value={secret} onChange={(e) => setSecret(e.target.value)} type="password" autoComplete="new-password" spellCheck={false} placeholder={r.hasSecret ? "Saved · paste a new one to replace it" : ""} className={`${inputCls} mt-1 font-mono text-[13px]`} />
          </label>
          {err && <p className="text-[12.5px] text-warn">{err}</p>}
          <button type="button" disabled={busy} onClick={save} className="h-10 rounded-full bg-ink text-[13.5px] font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save keys"}</button>
        </div>
      )}
    </div>
  );
}
