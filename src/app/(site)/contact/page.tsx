import Link from "next/link";
import { ContactForm } from "@/components/marketing/contact-form";
import { TOPICS, type Topic } from "./topics";

export const metadata = {
  title: "Contact · Knotfy",
  description: "Talk to the Knotfy team: help with your account, payments and plans, partnerships and press. We reply by email, usually within a day.",
  alternates: { canonical: "/contact" },
};

const ICONS: Record<Topic, string> = {
  support: "M12 21a9 9 0 1 0-9-9c0 1.6.4 3 1.1 4.3L3 21l4.7-1.1A9 9 0 0 0 12 21zM9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.5M12 16.5h.01",
  billing: "M3 7h18v10H3zM3 10h18M7 14h3",
  partner: "M8 11l-3 3a2.1 2.1 0 0 0 3 3l3-3M16 13l3-3a2.1 2.1 0 0 0-3-3l-3 3M9 15l6-6",
  other: "M4 6h16v12H4zM4 7l8 6 8-6",
};

export default function ContactPage() {
  return (
    <section className="mx-auto max-w-[1120px] px-5 pb-24 pt-14 sm:px-8 sm:pt-20">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16">
        <div>
          <p className="text-[14px] font-medium text-brand">Contact</p>
          <h1 className="mt-3 text-[40px] font-semibold leading-[1.04] tracking-[-0.045em] text-ink sm:text-[54px]">We&apos;re here to help.</h1>
          <p className="mt-4 max-w-[460px] text-[17px] leading-relaxed text-ink-2">Real people at Knotfy read every message. Pick what it&apos;s about and it goes straight to the right team. We usually reply within a day.</p>

          <ul className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {(Object.keys(TOPICS) as Topic[]).map((k) => (
              <li key={k}>
                <a href={`#${k}`} className="group flex h-full flex-col rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.06)] transition hover:shadow-[0_0_0_1.5px_var(--brand)]">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-brand">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICONS[k]} /></svg>
                  </span>
                  <span className="mt-4 text-[15.5px] font-semibold tracking-[-0.01em] text-ink">{TOPICS[k].label}</span>
                  <span className="mt-1 text-[13.5px] leading-snug text-muted">{TOPICS[k].blurb}</span>
                  <span className="mt-3 text-[13px] font-medium text-ink-2 group-hover:text-brand">{TOPICS[k].to}</span>
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-9 rounded-[24px] bg-[#06140c] p-6 text-white">
            <p className="text-[15.5px] font-semibold">Already selling with Knotfy?</p>
            <p className="mt-1 text-[14px] leading-relaxed text-white/70">Ask Knotfy, the assistant in your dashboard, answers most questions instantly, day or night.</p>
            <Link href="/dashboard" className="mt-4 inline-flex h-10 items-center rounded-full bg-[#00c46a] px-4 text-[14px] font-semibold text-[#06140c]">Open my dashboard</Link>
          </div>
        </div>

        <div className="lg:pt-2"><ContactForm /></div>
      </div>
    </section>
  );
}
