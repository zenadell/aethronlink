"use client";
import { useActionState, useState } from "react";
import { PLATFORMS, SOCIAL_KEYS, type SocialKey } from "@/lib/socials";
import { SocialIcon } from "@/components/social-icon";
import { saveCommunity } from "./actions";

const PICKABLE = SOCIAL_KEYS.filter((k) => k !== "wachannel" && k !== "wagroup");

export function CommunityForm({ whatsapp, socials }: { whatsapp: string; socials: { p: SocialKey; url: string }[] }) {
  const [state, action, pending] = useActionState(saveCommunity, undefined);
  const [list, setList] = useState(socials);
  const [adding, setAdding] = useState(false);
  const [wa, setWa] = useState(whatsapp);
  const isGroup = /chat\.whatsapp\.com/i.test(wa);
  const input = "h-10 w-full min-w-0 rounded-[12px] bg-black/[.04] px-3 text-[14px] outline-none focus:bg-black/[.06]";
  return (
    <form action={action} className="space-y-5 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
      <input type="hidden" name="socials" value={JSON.stringify(list)} />
      <label className="block text-[12.5px] text-muted">WhatsApp channel or group <b className="text-ink">(needed for the pop-up and email)</b>
        <input name="whatsapp" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="https://whatsapp.com/channel/…" className={`${input} mt-1`} />
      </label>
      {isGroup && <p className="-mt-3 rounded-[12px] bg-warn-soft px-3 py-2.5 text-[12.5px] leading-snug text-warn">This is a <b>group</b> link: everyone in a group can see each other&apos;s phone numbers. A <b>channel</b> (whatsapp.com/channel/…) keeps numbers private and suits announcements better. The pop-up and email will say &ldquo;group&rdquo; and won&apos;t promise privacy.</p>}

      <div>
        <p className="text-[12.5px] text-muted">Knotfy&apos;s socials</p>
        <ul className="mt-2 space-y-2">
          {list.map((x, i) => (
            <li key={`${x.p}-${i}`} className="flex items-center gap-2.5">
              <SocialIcon p={x.p} size={34} />
              <input value={x.url} onChange={(e) => setList((l) => l.map((y, j) => (j === i ? { ...y, url: e.target.value } : y)))} placeholder={`${PLATFORMS[x.p].name} link`} className={input} />
              <button type="button" aria-label={`Remove ${PLATFORMS[x.p].name}`} onClick={() => setList((l) => l.filter((_, j) => j !== i))} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-black/[.05]">✕</button>
            </li>
          ))}
        </ul>
        {adding ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {PICKABLE.filter((k) => !list.some((x) => x.p === k)).map((k) => (
              <button type="button" key={k} onClick={() => { setList((l) => [...l, { p: k, url: "" }]); setAdding(false); }} className="flex items-center gap-1.5 rounded-full bg-black/[.04] py-1 pl-1 pr-3 text-[12.5px] font-medium hover:bg-black/[.07]">
                <SocialIcon p={k} size={26} />{PLATFORMS[k].name}
              </button>
            ))}
            <button type="button" onClick={() => setAdding(false)} className="px-2 text-[12.5px] text-muted">Cancel</button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="mt-3 flex h-9 items-center gap-1.5 rounded-full bg-black/[.04] px-3.5 text-[13px] font-semibold hover:bg-black/[.07]">+ Add a social</button>
        )}
      </div>

      {state?.ok && <p className="rounded-[12px] bg-brand-soft px-3 py-2.5 text-[13.5px] text-brand-ink">{state.ok}</p>}
      {state?.error && <p className="rounded-[12px] bg-warn-soft px-3 py-2.5 text-[13.5px] text-warn">{state.error}</p>}
      <button disabled={pending} className="h-11 w-full rounded-full bg-ink text-[14px] font-semibold text-white disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
