import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { gate } from "@/lib/features";
import { CANCEL_CODE, businessName, forwardCodes, knotfyLine, liveKitConfig, minutesUsed, sellerFor, VOICES } from "@/lib/calls";
import { formatPhone } from "@/lib/phone";
import { CopyButton } from "@/components/admin/copy-button";
import { GuideSpot } from "@/components/guide-spot";
import { TestCall } from "@/components/calls/test-call";
import { NumberForm, OnSwitch, TeachForm } from "@/components/calls/forms";
import { markDone } from "./actions";

export const metadata = { title: "Call assistant · Knotfy" };

const KIND: Record<string, { label: string; tone: string }> = {
  order: { label: "Order", tone: "bg-[#e3f8ec] text-[#0a8f52]" },
  booking: { label: "Booking", tone: "bg-[#efeaff] text-[#6a4ae6]" },
  question: { label: "Question", tone: "bg-[#fff1da] text-[#b26b00]" },
  callback: { label: "Call back", tone: "bg-[#e6f0ff] text-[#2f6fdb]" },
  other: { label: "Message", tone: "bg-[#eef0f1] text-[#4f5559]" },
};
const when = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });
const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]";

function Step({ n, title, sub, done, children }: { n: number; title: string; sub: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section className={card}>
      <div className="flex items-start gap-3">
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${done ? "bg-[#0a9f5c] text-white" : "bg-brand-soft text-brand"}`}>{done ? "✓" : n}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-semibold leading-snug">{title}</p>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted">{sub}</p>
        </div>
      </div>
      <div className="mt-1 pl-10">{children}</div>
    </section>
  );
}

export default async function CallsPage() {
  await gate("callAgent");
  const user = await requireUser();
  const s = await sellerFor(user.id);
  if (!s?.link) redirect("/dashboard/links/new");
  const [line, used, calls] = await Promise.all([
    knotfyLine(),
    minutesUsed(user.id),
    db.callLog.findMany({ where: { userId: user.id, status: { not: "live" } }, orderBy: { startedAt: "desc" }, take: 30 }),
  ]);
  const a = s.agent;
  const name = businessName(s);
  const owner = (user.name || "").split(" ")[0] || "the owner";
  const L = s.link;
  const products = L.photos.filter((p) => p.name || p.price != null).length;
  const knows = [
    { ok: true, t: `Your business name: ${name}` },
    { ok: products > 0, t: products ? `${products} product${products === 1 ? "" : "s"} with names and prices` : "No product names and prices yet" },
    { ok: !!L.deliveryAreas || !!L.deliveryTime, t: L.deliveryAreas || L.deliveryTime ? "Your delivery details" : "No delivery details yet" },
    { ok: !!L.paymentMethods, t: L.paymentMethods ? "How customers pay you" : "No payment details yet" },
    { ok: !!L.city, t: L.city ? `Where you are: ${L.city}` : "No city yet" },
  ];
  const waiting = calls.filter((c) => c.status === "new" && c.channel === "phone").length;
  const ready = liveKitConfig().ready;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Suspense><GuideSpot /></Suspense>
      <div>
        <p className="text-[13px] font-medium text-brand">Call assistant</p>
        <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.02em]">Never miss a customer&apos;s call</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">When you&apos;re busy and can&apos;t pick up, your assistant answers as {name}. It tells callers about your products and prices, takes their order or message and number, and sends it all to you.</p>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {[
          { v: String(calls.filter((c) => c.channel === "phone").length), l: "calls answered" },
          { v: String(waiting), l: waiting === 1 ? "to call back" : "to call back" },
          { v: `${used}/${a?.minutesCap ?? 300}`, l: "minutes this month" },
        ].map((x) => (
          <div key={x.l} className="rounded-[18px] bg-white px-3.5 py-3 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
            <p className="text-[20px] font-semibold tracking-[-0.02em]">{x.v}</p>
            <p className="text-[12px] leading-snug text-muted">{x.l}</p>
          </div>
        ))}
      </div>

      {ready ? <TestCall business={name} /> : (
        <div className="rounded-[22px] bg-[#fff8ea] p-4 text-[14px] leading-relaxed text-[#7a4b00]">Knotfy is still connecting the voice line. You can set everything up below now; the test call opens here as soon as it&apos;s ready.</div>
      )}

      <Step n={1} done={!!a?.phone} title="Your business number" sub="The number customers call you on. Calls to it that you don't answer will come to your assistant.">
        <NumberForm phone={a?.phone ? formatPhone(a.phone).replace(/^\+234 ?/, "0") : ""} />
      </Step>

      <Step n={2} done={!!a?.notes} title="Teach your assistant" sub="It already knows what's on your Knotfy page. Add anything else a customer might ask.">
        <ul className="mt-3 space-y-1.5">
          {knows.map((k) => (
            <li key={k.t} className="flex items-start gap-2.5 text-[14px]">
              <span className={`mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-[10px] font-bold ${k.ok ? "bg-[#e3f8ec] text-[#0a8f52]" : "bg-[#fff1da] text-[#b26b00]"}`}>{k.ok ? "✓" : "!"}</span>
              <span className={k.ok ? "text-ink-2" : "text-muted"}>{k.t}</span>
            </li>
          ))}
        </ul>
        {knows.some((k) => !k.ok) && <Link href="/dashboard/profile" className="mt-2 inline-block text-[13.5px] font-semibold text-brand">Add the missing ones in Profile →</Link>}
        <TeachForm notes={a?.notes ?? ""} greeting={a?.greeting ?? ""} voice={a?.voice ?? "Kore"} voices={VOICES} autoGreeting={`Hello, you've reached ${name}. I'm ${owner}'s assistant. How can I help you today?`} />
      </Step>

      <Step n={3} done={!!a?.enabled} title="Send missed calls to your assistant" sub="Dial these codes once from the phone with your business number, the way you'd dial *310#. You'll see a message that it worked.">
        {line ? (
          <div className="mt-3 space-y-2">
            {forwardCodes(line).map((c) => (
              <div key={c.key} className="rounded-[16px] bg-black/[.035] p-3">
                <p className="text-[13px] font-medium text-muted">{c.label}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 basis-[11rem] break-all font-mono text-[16px] font-semibold tracking-wide">{c.code}</span>
                  <a href={`tel:${encodeURIComponent(c.code)}`} className="h-9 shrink-0 rounded-full bg-[#0a9f5c] px-4 text-[13px] font-semibold leading-9 text-white">Dial</a>
                  <CopyButton text={c.code} label="Copy" className="h-9 shrink-0 rounded-full bg-ink px-4 text-[13px] font-semibold text-white" />
                </div>
              </div>
            ))}
            <p className="text-[12.5px] leading-relaxed text-muted">On iPhone, copy the code and paste it in your Phone app. Your network may charge a forwarded call like a normal call. To stop forwarding any time, dial <span className="font-mono font-semibold text-ink-2">{CANCEL_CODE}</span>.</p>
          </div>
        ) : (
          <p className="mt-3 rounded-[14px] bg-black/[.035] p-3 text-[13.5px] text-muted">Your forwarding codes appear here as soon as Knotfy&apos;s phone line is connected.</p>
        )}
        <div className="mt-4 border-t border-black/[.06] pt-4"><OnSwitch on={!!a?.enabled} ready={!!a?.phone} /></div>
      </Step>

      <section className={card}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[16px] font-semibold">Calls your assistant took</p>
          {waiting > 0 && <span className="rounded-full bg-[#e3f8ec] px-2.5 py-0.5 text-[12px] font-semibold text-[#0a8f52]">{waiting} new</span>}
        </div>
        {calls.length === 0 ? (
          <p className="mt-2 text-[14px] text-muted">No calls yet. When your assistant answers one, you&apos;ll see who called and what they want here, and we&apos;ll email it to you too.</p>
        ) : (
          <ul className="mt-3 divide-y divide-black/[.06]">
            {calls.map((c) => {
              const back = c.callerPhone || c.caller;
              const k = KIND[c.kind] ?? KIND.other;
              const wa = back.replace(/\D/g, "").replace(/^0/, "234");
              return (
                <li key={c.id} className={`py-3.5 ${c.status === "done" ? "opacity-60" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${k.tone}`}>{k.label}</span>
                    {c.channel === "web" && <span className="rounded-full bg-black/[.05] px-2 py-0.5 text-[11.5px] font-semibold text-muted">Test</span>}
                    <span className="text-[14.5px] font-semibold">{c.callerName || (back ? formatPhone(back) : "Unknown caller")}</span>
                    <span className="ml-auto text-[12px] text-muted">{when(c.startedAt)} · {Math.max(1, Math.round(c.seconds / 60))} min</span>
                  </div>
                  {c.need && <p className="mt-1 text-[14px] font-medium text-ink-2">{c.need}</p>}
                  {c.summary && <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted">{c.summary}</p>}
                  {c.details && <p className="mt-1 rounded-[12px] bg-black/[.035] px-3 py-2 text-[13px] leading-relaxed text-ink-2">{c.details}</p>}
                  {c.channel === "phone" && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {back && <a href={`tel:${back}`} className="h-9 rounded-full bg-ink px-4 text-[13px] font-semibold leading-9 text-white">Call back</a>}
                      {wa.length >= 10 && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="h-9 rounded-full bg-[#e3f8ec] px-4 text-[13px] font-semibold leading-9 text-[#0a8f52]">WhatsApp</a>}
                      {c.status === "new" && <form action={markDone.bind(null, c.id)}><button className="h-9 rounded-full bg-black/[.05] px-4 text-[13px] font-semibold text-ink-2">Done</button></form>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
