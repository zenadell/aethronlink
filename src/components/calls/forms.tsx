"use client";
import { useActionState, useState, useTransition } from "react";
import { saveNumber, saveTeach, setOn } from "@/app/dashboard/calls/actions";

type Res = { ok?: string; error?: string };
const field = "w-full rounded-[14px] bg-black/[.04] px-4 py-3 text-[15px] outline-none ring-[#0a9f5c]/40 focus:bg-white focus:ring-2";
const btn = "h-11 rounded-full bg-ink px-5 text-[14px] font-semibold text-white disabled:opacity-60";

function Note({ r }: { r: Res }) {
  if (r.error) return <p role="alert" className="text-[13.5px] font-medium text-[#c2410c]">{r.error}</p>;
  if (r.ok) return <p className="text-[13.5px] font-medium text-[#0a8f52]">{r.ok}</p>;
  return null;
}

export function NumberForm({ phone }: { phone: string }) {
  const [r, act, pending] = useActionState(saveNumber, {} as Res);
  return (
    <form action={act} className="mt-3 space-y-2.5">
      <input id="guide-callphone" name="phone" type="tel" inputMode="tel" defaultValue={phone} placeholder="0803 123 4567" className={field} required />
      <div className="flex items-center gap-3">
        <button disabled={pending} className={btn}>{pending ? "Saving…" : "Save number"}</button>
        <Note r={r} />
      </div>
    </form>
  );
}

export function TeachForm({ notes, greeting, voice, voices, autoGreeting }: { notes: string; greeting: string; voice: string; voices: readonly { id: string; label: string; sex: string }[]; autoGreeting: string }) {
  const [r, act, pending] = useActionState(saveTeach, {} as Res);
  const [v, setV] = useState(voice);
  return (
    <form action={act} className="mt-3 space-y-4">
      <label className="block">
        <span className="text-[13.5px] font-semibold">Anything else it should know</span>
        <span className="mt-0.5 block text-[13px] text-muted">Opening hours, services, where you are, questions people always ask. Write it the way you&apos;d tell a new staff member.</span>
        <textarea name="notes" defaultValue={notes} rows={5} maxLength={2000} placeholder={"We open Monday to Saturday, 9am to 7pm.\nWe're at 12 Admiralty Way, Lekki.\nCustom orders take 5 days.\nWe don't do pay on delivery outside Lagos."} className={`${field} mt-2 resize-y leading-relaxed`} />
      </label>
      <label className="block">
        <span className="text-[13.5px] font-semibold">How it says hello <span className="font-normal text-muted">(optional)</span></span>
        <input name="greeting" defaultValue={greeting} maxLength={200} placeholder={autoGreeting} className={`${field} mt-2`} />
      </label>
      <div>
        <p className="text-[13.5px] font-semibold">Its voice</p>
        <input type="hidden" name="voice" value={v} />
        <div className="mt-2 grid grid-cols-2 gap-2">
          {voices.map((x) => (
            <button key={x.id} type="button" onClick={() => setV(x.id)} aria-pressed={v === x.id}
              className={`rounded-[14px] px-3.5 py-2.5 text-left transition ${v === x.id ? "bg-[#0b1a12] text-white" : "bg-black/[.04] text-ink"}`}>
              <span className="block text-[14px] font-semibold">{x.label}</span>
              <span className={`block text-[12px] ${v === x.id ? "text-white/60" : "text-muted"}`}>{x.sex}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={btn}>{pending ? "Saving…" : "Save"}</button>
        <Note r={r} />
      </div>
    </form>
  );
}

export function OnSwitch({ on, ready }: { on: boolean; ready: boolean }) {
  const [pending, start] = useTransition();
  const [r, setR] = useState<Res>({});
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-[16px] font-semibold">{on ? "Your assistant is answering" : "Your assistant is off"}</p>
        <p className="mt-0.5 text-[13.5px] text-muted">{on ? "Calls you miss are answered for you." : ready ? "Switch it on once you've dialled the codes below." : "Add your number in step 1 first."}</p>
        <Note r={r} />
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label="Assistant on" disabled={pending || (!on && !ready)}
        onClick={() => start(async () => setR(await setOn(!on)))}
        className={`relative h-8 w-14 shrink-0 rounded-full transition ${on ? "bg-[#0a9f5c]" : "bg-black/15"} disabled:opacity-50`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
      </button>
    </div>
  );
}
