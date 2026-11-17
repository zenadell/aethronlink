import Link from "next/link";
import type { Coach } from "@/lib/coach";
import { fmtMoney } from "@/lib/money";
import { TintIcon } from "./tint-icon";
import { LogSaleButton, type ChannelOpt } from "../log-sale";

const ICON: Record<string, string> = { log: "money", double: "bolt", fix: "target", followup: "chat", winback: "users", time: "clock", shield: "shield", trust: "pin" };

export function CoachCard({ coach, currency, opts, sym }: { coach: Coach; currency: string; opts: ChannelOpt[]; sym: string }) {
  if (!coach.moves.length) return null;
  return (
    <section className="rise rise-4 glass-card relative overflow-hidden rounded-[28px] p-5 sm:p-7">
      <div className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-[#e4dcff] opacity-70 blur-[70px]" />
      <div className="pointer-events-none absolute -right-16 bottom-[-30%] h-64 w-72 rounded-full bg-[#d3e6ff] opacity-60 blur-[70px]" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-gradient-to-br from-[#9c87ff] via-[#6a4dff] to-[#0a84ff] text-white shadow-[0_12px_28px_-10px_rgba(106,77,255,.75),inset_0_1px_0_rgba(255,255,255,.35)]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>
          </span>
          <div>
            <p className="text-[14px] font-semibold text-[#5a3fe0]">Your growth coach · today</p>
            <p className="mt-1 max-w-2xl text-[17px] leading-snug tracking-[-0.01em] text-ink">{coach.headline}</p>
          </div>
        </div>
        <span className="rounded-full bg-white/80 px-3 py-1 text-[12px] text-muted shadow-[0_0_0_1px_rgba(0,0,0,.05)]">{coach.by === "ai" ? "Picked by AI from your numbers" : "From your numbers"}</span>
      </div>

      <div className="grid-cols-1 relative mt-6 grid gap-3 lg:grid-cols-3">
        {coach.moves.map((m, i) => (
          <div key={m.id} className="flex flex-col rounded-[22px] bg-white/85 p-4 shadow-[0_0_0_1px_rgba(0,0,0,.05),0_8px_24px_-16px_rgba(0,0,0,.25)] sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[12px] font-medium text-faint"><TintIcon name={ICON[m.id] ?? "bolt"} tint={m.tint} size={26} /> Move {i + 1}</span>
              {m.impact ? <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-semibold tabular text-brand-ink">+{fmtMoney(m.impact, currency, true)}/mo</span> : null}
            </div>
            <p className="mt-3 text-[16px] font-semibold leading-snug tracking-[-0.015em] text-ink">{m.title}</p>
            <p className="mt-1.5 flex-1 text-[13.5px] leading-relaxed text-ink-2">{m.body}</p>
            <div className="mt-4">
              {m.id === "log" ? (
                <LogSaleButton channels={opts} currencySymbol={sym} label={m.cta.label} variant="primary" className="!h-9 !px-4 !text-[13px]" />
              ) : (
                <Link href={m.cta.href} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-white transition hover:bg-black">{m.cta.label} <span aria-hidden>→</span></Link>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="relative mt-4 text-[11.5px] text-faint">Estimates use your own conversion and order values. Real results depend on what you post.</p>
    </section>
  );
}
