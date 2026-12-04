"use client";
import { useActionState } from "react";
import { applyForBadge } from "./actions";

const field = "w-full rounded-[14px] bg-black/[.04] px-4 py-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-[#0a9f5c]/40 sm:text-[15px]";

export function ApplyForm() {
  const [r, act, pending] = useActionState(applyForBadge, {} as { ok?: string; error?: string });
  if (r.ok) return <p className="rounded-[20px] bg-[#e3f8ec] p-4 text-[14px] font-medium text-[#0a6b3f]">{r.ok}</p>;
  return (
    <form action={act} className="space-y-4 rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
      <div><p className="text-[16px] font-semibold">Confirm who you are</p><p className="mt-0.5 text-[13.5px] text-muted">Only the Knotfy team sees this. We delete the pictures as soon as we decide.</p></div>
      <label className="block"><span className="text-[13.5px] font-semibold">Full name, exactly as on your ID</span><input name="legalName" required className={`${field} mt-1.5`} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="text-[13.5px] font-semibold">ID type</span>
          <select name="idType" required className={`${field} mt-1.5`} defaultValue=""><option value="" disabled>Choose…</option><option value="nin">NIN slip or card</option><option value="passport">International passport</option><option value="drivers">Driver&apos;s licence</option><option value="voters">Voter&apos;s card</option></select>
        </label>
        <label className="block"><span className="text-[13.5px] font-semibold">ID number <span className="font-normal text-muted">(optional)</span></span><input name="idNumber" className={`${field} mt-1.5`} /></label>
      </div>
      {[["idImage", "Photo of your ID", "All four corners in view, no glare.", true], ["selfie", "Selfie holding your ID", "Your face and the ID together, both clear.", true], ["proof", "Business proof (optional)", "CAC certificate, shop front or a delivery receipt.", false]].map(([n, l, h, req]) => (
        <label key={n as string} className="block rounded-[16px] bg-black/[.03] p-3.5">
          <span className="text-[13.5px] font-semibold">{l}</span><span className="block text-[12.5px] text-muted">{h}</span>
          <input type="file" name={n as string} accept="image/*" capture={n === "selfie" ? "user" : undefined} required={req as boolean} className="mt-2 block w-full text-[13.5px] file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-[13px] file:font-semibold file:text-white" />
        </label>
      ))}
      <label className="block"><span className="text-[13.5px] font-semibold">Anything we should know <span className="font-normal text-muted">(optional)</span></span><textarea name="note" rows={2} maxLength={300} className={`${field} mt-1.5 resize-none`} /></label>
      {r.error && <p role="alert" className="text-[13.5px] font-medium text-[#c2410c]">{r.error}</p>}
      <button disabled={pending} className="h-12 w-full rounded-full bg-[#0b1a12] text-[15px] font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Send for verification"}</button>
    </form>
  );
}
