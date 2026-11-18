"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Until a seller has a link, pages that depend on one show a single, clear next step
 * instead of empty charts and "0 of 0" counters.
 */
type Copy = { kicker: string; title: string; body: string };
const COPY: Record<string, Copy> = {
  overview: { kicker: "Welcome to Knotfy", title: "Let's get your first tracked chat.", body: "Claim your link once, share it where you post, and Knotfy shows you which post brings the buyers and the money." },
  "/dashboard/studio": { kicker: "Your Knotfy Agent", title: "Your agent needs your link first.", body: "It writes every post and reply with your own tracked link inside, so you can see which one made money." },
  "/dashboard/promote": { kicker: "Promote", title: "Get found once your link is live.", body: "List your business on Knotfy Explore and run Boost ads. Every chat they bring arrives tagged." },
  "/dashboard/sales": { kicker: "Sales", title: "Sales start with your link.", body: "Every chat from your link carries a ref code. When a buyer pays, log it in five seconds and see which post earned it." },
  "/dashboard/customers": { kicker: "Customer book", title: "Your customer book fills itself.", body: "Each sale you log adds the buyer here, so you keep your customers even if your WhatsApp number is banned." },
  "/dashboard/profile": { kicker: "Profile", title: "Your profile starts with your link.", body: "Add your logo, product photos and socials so buyers can check you out before they chat." },
  "/dashboard/report": { kicker: "Monday money report", title: "Your first report is a week away.", body: "Every Monday you'll see what sold, where it came from, and what to post more of." },
};

const STEPS = [
  { t: "Claim your link", b: "Your name, your WhatsApp number. One minute." },
  { t: "Share it where you post", b: "Instagram bio, Status, TikTok, flyers. Each gets its own link." },
  { t: "See who brings the money", b: "Chats arrive tagged. Log sales and watch each channel's revenue." },
];

export function FirstRun({ page = "overview", name }: { page?: string; name?: string }) {
  const c = COPY[page] ?? COPY.overview;
  return (
    <div className="mx-auto max-w-[640px] py-2 sm:py-8">
      <div className="rise relative overflow-hidden rounded-[30px] bg-white p-6 shadow-[0_0_0_1px_rgba(0,0,0,.05),0_24px_60px_-30px_rgba(5,60,35,.35)] sm:p-9">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#c9f0dc] opacity-70 blur-[70px]" />
        <p className="relative text-[13px] font-semibold text-[#008f4b]">{page === "overview" && name ? `Welcome, ${name}` : c.kicker}</p>
        <h1 className="relative mt-2 text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[38px]">{c.title}</h1>
        <p className="relative mt-3 max-w-[480px] text-[15px] leading-relaxed text-muted">{c.body}</p>

        <ol className="relative mt-7 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.t} className={`flex items-start gap-3.5 rounded-2xl p-3.5 ${i === 0 ? "bg-[#effaf4] shadow-[inset_0_0_0_1px_rgba(0,178,94,.18)]" : "bg-black/[.025]"}`}>
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold ${i === 0 ? "bg-[#00c46a] text-[#06140c]" : "bg-white text-muted shadow-[0_0_0_1px_rgba(0,0,0,.08)]"}`}>{i + 1}</span>
              <span>
                <span className="block text-[14.5px] font-semibold text-ink">{s.t}</span>
                <span className="block text-[13.5px] leading-snug text-muted">{s.b}</span>
              </span>
            </li>
          ))}
        </ol>

        <Link href="/dashboard/links/new" className="relative mt-7 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#00c46a] text-[15.5px] font-semibold text-[#06140c] shadow-[0_10px_24px_-12px_rgba(0,160,85,.9)] transition hover:bg-[#00b862] sm:w-auto sm:px-8">
          Create my link
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </Link>
        <p className="relative mt-3 text-[12.5px] text-muted">Then start your 7-day free trial of Pro.</p>
      </div>
    </div>
  );
}

/** Wraps dashboard pages: shows FirstRun on link-dependent pages until the first link exists. */
export function FirstRunGate({ hasLink, children }: { hasLink: boolean; children: React.ReactNode }) {
  const path = usePathname();
  if (!hasLink && path in COPY) return <FirstRun page={path} />;
  return <>{children}</>;
}

/** Hides its children on pages that already handle billing themselves (trial start, checkout). */
export function HideOnBillingFlows({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path.startsWith("/dashboard/start-trial") || path.startsWith("/dashboard/checkout")) return null;
  return <>{children}</>;
}
