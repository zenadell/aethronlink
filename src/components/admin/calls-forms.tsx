"use client";
import { useActionState } from "react";
import { connectLine, saveServer } from "@/app/admin/calls/actions";

type Res = { ok?: string; error?: string };
const field = "w-full rounded-[12px] bg-black/[.04] px-3.5 py-2.5 text-[14px] outline-none focus:bg-white focus:ring-2 focus:ring-[#0a9f5c]/40";
const Note = ({ r }: { r: Res }) => r.error ? <p role="alert" className="text-[13px] font-medium text-[#c2410c]">{r.error}</p> : r.ok ? <p className="text-[13px] font-medium text-[#0a8f52]">{r.ok}</p> : null;

export function LineForm({ line }: { line: string }) {
  const [r, act, pending] = useActionState(connectLine, {} as Res);
  return (
    <form action={act} className="mt-3 space-y-2.5">
      <label className="block text-[13px] font-semibold">Phone number<input name="line" defaultValue={line} placeholder="0201 343 1234" className={`${field} mt-1 font-mono`} required /></label>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <label className="block text-[13px] font-semibold">SIP username <span className="font-normal text-muted">(if STN gives one)</span><input name="user" autoComplete="off" className={`${field} mt-1`} /></label>
        <label className="block text-[13px] font-semibold">SIP password <span className="font-normal text-muted">(if STN gives one)</span><input name="pass" type="password" autoComplete="new-password" className={`${field} mt-1`} /></label>
      </div>
      <label className="block text-[13px] font-semibold">STN&apos;s server addresses <span className="font-normal text-muted">(if STN gives IPs instead)</span><input name="ips" placeholder="41.0.0.1, 41.0.0.2" className={`${field} mt-1 font-mono`} /></label>
      <div className="flex items-center gap-3"><button disabled={pending} className="h-10 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white disabled:opacity-60">{pending ? "Connecting…" : line ? "Reconnect the line" : "Connect the line"}</button><Note r={r} /></div>
    </form>
  );
}

export function ServerForm({ server }: { server: string }) {
  const [r, act, pending] = useActionState(saveServer, {} as Res);
  return (
    <form action={act} className="mt-3 flex flex-wrap items-center gap-2">
      <input name="server" defaultValue={server} placeholder="https://knotfy-voice.onrender.com" className={`${field} min-w-0 flex-1 font-mono`} />
      <button disabled={pending} className="h-10 rounded-full bg-ink px-5 text-[13.5px] font-semibold text-white disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
      <Note r={r} />
    </form>
  );
}
