"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { makeFilm, makeWorkerKey } from "./actions";

const field = "w-full rounded-[14px] bg-black/[.04] px-4 py-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-[#0a9f5c]/40 sm:text-[15px]";

type Product = { id: string; name: string; price: string | null };
type Choice = { id: string; name: string; about: string };

export function FilmForm({ linkId, products, facts, formats, voices }: { linkId: string; products: Product[]; facts: string[]; formats: Choice[]; voices: [string, string][] }) {
  const [r, act, pending] = useActionState(makeFilm, {} as { ok?: string; error?: string });
  const usable = products.filter((p) => p.name && p.price);
  const [picked, setPicked] = useState<string[]>(() => usable.slice(0, 3).map((p) => p.id));
  const toggle = (id: string) => setPicked((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 4 ? s : [...s, id]));

  return (
    <form action={act} className="space-y-5 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
      <input type="hidden" name="linkId" value={linkId} />
      {picked.map((id) => <input key={id} type="hidden" name="photo" value={id} />)}

      <div>
        <div className="flex items-baseline justify-between"><p className="text-[16px] font-semibold">1. Your products</p><span className="text-[13px] text-muted">{picked.length} of 4 picked</span></div>
        <p className="mt-0.5 text-[13.5px] text-muted">Pick 2 to 4. Their names and prices show in the film exactly as on your page.</p>
        <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {products.map((p) => {
            const ok = !!(p.name && p.price), on = picked.includes(p.id);
            return (
              <button type="button" key={p.id} disabled={!ok} onClick={() => toggle(p.id)} aria-pressed={on}
                className={`relative overflow-hidden rounded-[16px] text-left transition ${on ? "ring-2 ring-[#0a9f5c]" : "ring-1 ring-black/[.07]"} ${ok ? "" : "opacity-45"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photo/${p.id}`} alt="" className="aspect-square w-full object-cover" />
                <span className="block truncate px-2 pt-1.5 text-[12.5px] font-medium">{p.name || "No name"}</span>
                <span className="block truncate px-2 pb-2 text-[12px] text-muted">{p.price || "No price"}</span>
                {on && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-[#0a9f5c] text-[12px] font-bold text-white">✓</span>}
              </button>
            );
          })}
        </div>
        {usable.length < products.length && <p className="mt-2 text-[12.5px] text-muted">Faded photos need a name and a price first (Profile → Products).</p>}
      </div>

      <div>
        <p className="text-[16px] font-semibold">2. The style</p>
        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
          {formats.map((f, i) => (
            <label key={f.id} className="flex cursor-pointer gap-3 rounded-[16px] bg-black/[.03] p-3.5 has-[:checked]:bg-[#e3f8ec] has-[:checked]:ring-2 has-[:checked]:ring-[#0a9f5c]">
              <input type="radio" name="format" value={f.id} defaultChecked={i === 0} className="mt-1 accent-[#0a9f5c]" />
              <span><span className="block text-[14.5px] font-semibold">{f.name}</span><span className="block text-[13px] text-muted">{f.about}</span></span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <p className="text-[16px] font-semibold">3. Why buyers can trust you</p>
        <p className="mt-0.5 text-[13.5px] text-muted">Up to three short, true lines. We filled them from your page; change them if you like.</p>
        <div className="mt-2.5 space-y-2">
          {[0, 1, 2].map((i) => <input key={i} name={`fact${i + 1}`} defaultValue={facts[i] ?? ""} maxLength={30} placeholder={["Delivery across Lagos", "Pay on delivery", "Shop in Ikeja"][i]} className={field} />)}
        </div>
      </div>

      <label className="block">
        <span className="text-[16px] font-semibold">4. The voice</span>
        <select name="voice" defaultValue="warm_female" className={`${field} mt-2.5`}>
          {voices.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>

      {r.error && <p role="alert" className="text-[13.5px] font-medium text-[#c2410c]">{r.error}</p>}
      {r.ok && <p className="rounded-[16px] bg-[#e3f8ec] p-3.5 text-[13.5px] font-medium text-[#0a6b3f]">{r.ok}</p>}
      <button disabled={pending || picked.length < 2} className="h-12 w-full rounded-full bg-[#0b1a12] text-[15px] font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Make my film"}</button>
    </form>
  );
}

/** While a film is being made, the page checks again every few seconds. */
export function KeepFresh({ on }: { on: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => router.refresh(), 8000);
    return () => clearInterval(t);
  }, [on, router]);
  return null;
}

/** Admins: make the key the Mac's film worker uses (shown once, to paste into app/.env). */
export function WorkerKey({ has }: { has: boolean }) {
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const line = key ? `FILMS_WORKER_KEY=${key}` : "";
  if (key) return (
    <div className="mt-3 rounded-[14px] bg-white/[.08] p-3 text-[13px] text-white/80">
      <p>Add this line to <code>app/.env</code> on the Mac, then start the worker. It is shown only once.</p>
      <code className="mt-2 block break-all rounded-[10px] bg-black/40 px-3 py-2 text-[12px] text-white">{line}</code>
      <button type="button" onClick={() => navigator.clipboard.writeText(line)} className="mt-2 rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#0b1a12]">Copy</button>
    </div>
  );
  return (
    <button type="button" disabled={busy} onClick={async () => { if (has && !confirm("Make a new worker key? The old one stops working.")) return; setBusy(true); const r = await makeWorkerKey(); setBusy(false); if (r.key) setKey(r.key); }}
      className="mt-3 rounded-full bg-white/[.12] px-3.5 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-60">{busy ? "Making…" : has ? "Make a new worker key" : "Make the worker key"}</button>
  );
}
