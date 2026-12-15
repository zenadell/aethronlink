"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { NAV_GROUPS, TONES, isActive, type NavItem } from "./nav-groups";
import { IconChat, IconChevron, IconClose, IconMenu, IconSearch } from "./icons";
import { Avatar } from "./avatar";
import { LinkPending } from "./nav-pending";
import { LiquidLight, type Season } from "./liquid-light";

/**
 * The phone menu: everything in Knotfy in one place, grouped, each item explained in a few plain words.
 * Opens from ☰ (and, in the home-screen app, by swiping in from the left edge); swipe it left to close.
 * A search box finds anything by everyday words ("price", "instagram", "pay"); if nothing matches, it
 * offers to ask the helper. The bottom tabs stay as they are: this is the "everything else" place.
 */
export type MenuData = {
  name: string; planLabel: string; planCta: string | null;
  slug: string | null; host: string; logo: string | null;
  hide: string[]; fresh: string[]; season?: Season;
};

const OPEN_EVT = "kn-menu-open";
export const openMenu = () => window.dispatchEvent(new Event(OPEN_EVT));

export function MenuButton() {
  const [hint, setHint] = useState(false);
  // First visits only: a small "Everything is here" hint under ☰, when no pop-up is on screen.
  useEffect(() => {
    let seen = "1";
    try { seen = localStorage.getItem("kn-menu-hint") ?? ""; } catch {}
    if (seen) return;
    const t = setTimeout(() => {
      if (document.querySelector('[role="dialog"]')) return; // a pop-up is showing: try next visit
      setHint(true);
      try { localStorage.setItem("kn-menu-hint", "1"); } catch {}
    }, 3500);
    const h = setTimeout(() => setHint(false), 12000);
    return () => { clearTimeout(t); clearTimeout(h); };
  }, []);
  return (
    <span className="relative lg:hidden">
      <button type="button" data-tour="menu" onClick={() => { setHint(false); openMenu(); }} aria-label="Open the menu: everything in Knotfy"
        className="grid h-9 w-9 place-items-center rounded-full bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.07),0_1px_2px_rgba(0,0,0,.05)] transition active:scale-95">
        <IconMenu className="h-[19px] w-[19px]" />
      </button>
      {hint && (
        <button type="button" onClick={() => { setHint(false); openMenu(); }} className="kn-pop absolute left-0 top-[46px] z-50 w-max max-w-[230px] rounded-[14px] bg-[#0b1a12] px-3.5 py-2.5 text-left text-[13px] leading-snug text-white shadow-[0_16px_40px_-14px_rgba(0,0,0,.6)]">
          <span className="absolute -top-1.5 left-3.5 h-3 w-3 rotate-45 bg-[#0b1a12]" />
          <b className="font-semibold">Everything is in here.</b> Tap to see all of Knotfy, grouped.
        </button>
      )}
    </span>
  );
}

export function MobileMenu({ data }: { data: MenuData }) {
  const path = usePathname();
  const wantsMenu = useSearchParams().get("menu") === "1"; // e.g. an announcement's "Open the menu" button
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [drag, setDrag] = useState(0); // px the panel is dragged left while closing with a swipe
  const [copied, setCopied] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; t: number; horizontal: boolean | null } | null>(null);
  const [mounted, setMounted] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const missRef = useRef("");
  // Closed (and done sliding away): hidden completely, with its moving light off, so it never slows the page behind it.
  const [awake, setAwake] = useState(false);
  useEffect(() => { if (open) { setAwake(true); return; } const t = setTimeout(() => setAwake(false), 450); return () => clearTimeout(t); }, [open]);
  const alive = open || awake;

  useEffect(() => { setMounted(true); try { setSeen(JSON.parse(localStorage.getItem("kn-seen-new") || "[]")); } catch {} }, []);
  useEffect(() => { const o = () => setOpen(true); window.addEventListener(OPEN_EVT, o); return () => window.removeEventListener(OPEN_EVT, o); }, []);
  useEffect(() => { setOpen(false); }, [path]); // tapped an item: close as the page changes
  useEffect(() => {
    if (!wantsMenu) return;
    const u = new URL(window.location.href);
    u.searchParams.delete("menu");
    window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    // Open now (not on a timer: tidying the address above re-runs this effect and would cancel it).
    if (window.innerWidth < 1024) setOpen(true);
  }, [wantsMenu]);
  useEffect(() => {
    if (open) return;
    // Searched and found nothing, then closed the menu: the smart helper may offer to find it.
    if (missRef.current) {
      const q = missRef.current; missRef.current = "";
      (document.activeElement as HTMLElement | null)?.blur?.(); // the search box no longer has focus once the menu is closed
      setTimeout(() => window.dispatchEvent(new CustomEvent("kn-search-miss", { detail: { q } })), 450);
    }
    setQ(""); setDrag(0);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    // Focus the panel itself (not the search box, which would pop up the phone keyboard).
    setTimeout(() => panel.current?.focus({ preventScroll: true }), 60);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", k); };
  }, [open]);

  // In the home-screen app (no browser back-swipe to clash with), swiping in from the left edge opens it.
  useEffect(() => {
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    let sx = -1, sy = 0;
    const ts = (e: TouchEvent) => { const t = e.touches[0]; sx = t.clientX < 22 ? t.clientX : -1; sy = t.clientY; };
    const tm = (e: TouchEvent) => { if (sx < 0) return; const t = e.touches[0]; if (t.clientX - sx > 60 && Math.abs(t.clientY - sy) < 40) { sx = -1; setOpen(true); } };
    window.addEventListener("touchstart", ts, { passive: true });
    window.addEventListener("touchmove", tm, { passive: true });
    return () => { window.removeEventListener("touchstart", ts); window.removeEventListener("touchmove", tm); };
  }, []);

  const resolve = (it: NavItem) => (it.href === "@mypage" ? (data.slug ? `/p/${data.slug}` : null) : it.href);
  const isNew = (href: string) => data.fresh.some((f) => f.split("|")[0] === href && !seen.includes(f));
  // Sellers type questions, not keywords: match any meaningful word, best matches first.
  const STOP = new Set("how do does i to my me the a an is are can where what want get got more fast please and or for of on in with it you your we our there make".split(" "));
  const words = q.trim().toLowerCase().split(/[^a-z0-9&]+/).filter((w) => w.length > 1 && !STOP.has(w));
  const groups = useMemo(() => {
    return NAV_GROUPS.map((g) => {
      const scored = g.items
        .filter((it) => !data.hide.includes(it.href) && resolve(it))
        .map((it) => { const text = `${it.label} ${it.desc} ${it.keywords ?? ""} ${g.label}`.toLowerCase(); return { it, score: words.filter((w) => text.includes(w) || (w.length > 4 && text.includes(w.slice(0, -1)))).length }; })
        .filter((x) => !q.trim() || x.score > 0)
        .sort((a, b) => b.score - a.score);
      return { ...g, items: scored.map((x) => x.it) };
    }).filter((g) => g.items.length);
  }, [q, data.hide, data.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  const question = q.trim().split(/\s+/).length >= 3;
  useEffect(() => { missRef.current = q.trim().length >= 3 && !groups.length ? q.trim() : ""; }, [q, groups.length]);

  const askHelper = () => { setOpen(false); window.dispatchEvent(new CustomEvent("kn-help", { detail: { text: q.trim() } })); };
  const copy = async () => { try { await navigator.clipboard.writeText(`https://${data.host}/${data.slug}`); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} };

  // Swipe the open panel to the left to close it (follows the finger).
  const onTouchStart = (e: React.TouchEvent) => { const t = e.touches[0]; start.current = { x: t.clientX, y: t.clientY, t: Date.now(), horizontal: null }; };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = start.current; if (!s) return;
    const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (s.horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) s.horizontal = Math.abs(dx) > Math.abs(dy);
    if (s.horizontal) setDrag(Math.min(0, dx));
  };
  const onTouchEnd = () => {
    const s = start.current; start.current = null;
    if (!s?.horizontal) return;
    const w = panel.current?.offsetWidth ?? 320;
    const fast = Date.now() - s.t < 250 && drag < -40;
    if (drag < -w * 0.3 || fast) setOpen(false); else setDrag(0);
  };

  if (!mounted) return null;
  const width = "min(88vw, 372px)";
  return createPortal(
    <div className={`fixed inset-0 z-[85] ${open ? "" : "pointer-events-none"} ${alive ? "" : "invisible"}`} aria-hidden={!open}>
      <button type="button" tabIndex={-1} aria-label="Close the menu" onClick={() => setOpen(false)}
        className="absolute inset-0 bg-[#0b1a12]/35 backdrop-blur-[3px] transition-opacity duration-300 motion-reduce:transition-none"
        style={{ opacity: open ? Math.max(0, 1 + drag / 320) : 0 }} />
      <div ref={panel} tabIndex={-1} role={open ? "dialog" : undefined} aria-modal={open || undefined} aria-label="Knotfy menu" {...(!open ? { inert: true } : {})}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
        className={`absolute inset-y-0 left-0 flex flex-col overflow-hidden rounded-r-[30px] outline-none bg-[#f7f7f4] shadow-[24px_0_80px_-30px_rgba(0,0,0,.45)] motion-reduce:transition-none ${drag ? "" : "transition-transform duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1)]"}`}
        style={{ width, transform: open ? `translateX(${drag}px)` : "translateX(-104%)" }}>

        {/* Your business, at a glance */}
        <div className="relative shrink-0 overflow-hidden bg-[#0b1a12] px-5 pb-5 pt-[calc(env(safe-area-inset-top)+18px)] text-white">
          {alive && <LiquidLight season={data.season ?? null} fall={240} />}
          <div className="relative flex items-start gap-3">
            {data.logo
              ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/photo/${data.logo}`} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover shadow-[0_0_0_2px_rgba(255,255,255,.9)]" />
              : <span className="shrink-0 rounded-full shadow-[0_0_0_2px_rgba(255,255,255,.9)]"><Avatar name={data.name} size={48} /></span>}
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="truncate text-[17px] font-semibold leading-tight tracking-[-0.01em]">{data.name}</p>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11.5px] font-medium text-white/85"><span className="h-1.5 w-1.5 rounded-full bg-[#5ee39a]" />{data.planLabel}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close the menu" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white transition active:scale-95"><IconClose className="h-[18px] w-[18px]" /></button>
          </div>
          {data.slug ? (
            <div className="relative mt-4 flex items-center gap-2 rounded-[16px] bg-white/[.08] p-1.5 pl-3.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]">
              <span className="min-w-0 flex-1 truncate text-[13.5px] text-white/70">{data.host}/<b className="font-semibold text-white">{data.slug}</b></span>
              <button type="button" onClick={copy} className="h-8 shrink-0 rounded-full bg-white/12 px-3 text-[12.5px] font-semibold text-white transition active:scale-95">{copied ? "Copied ✓" : "Copy"}</button>
              <Link href={`/p/${data.slug}`} target="_blank" className="flex h-8 shrink-0 items-center rounded-full bg-[#00c46a] px-3 text-[12.5px] font-semibold text-[#04120a] transition active:scale-95">View ↗</Link>
            </div>
          ) : (
            <Link href="/dashboard/links/new" className="relative mt-4 flex h-11 items-center justify-center rounded-full bg-[#00c46a] text-[14px] font-semibold text-[#04120a]">Create my page</Link>
          )}
          {data.planCta && <Link href="/dashboard/billing" className="relative mt-2.5 flex items-center justify-between rounded-[14px] px-1 text-[12.5px] text-white/70"><span>Keep your page live and growing</span><span className="font-semibold text-[#5ee39a]">{data.planCta} →</span></Link>}
        </div>

        {/* Find anything */}
        <div className="shrink-0 px-4 pb-1 pt-4">
          <label className="flex h-11 items-center gap-2.5 rounded-[14px] bg-white px-3.5 shadow-[0_0_0_1px_rgba(0,0,0,.06),0_1px_2px_rgba(0,0,0,.04)] focus-within:shadow-[0_0_0_2px_#0a9f5c]">
            <IconSearch className="h-[18px] w-[18px] text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: price, Instagram, pay…" aria-label="Find anything in Knotfy"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted/80" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear" className="text-muted"><IconClose className="h-4 w-4" /></button>}
          </label>
        </div>

        {/* Everything, grouped */}
        <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-1" aria-label="Everything in Knotfy">
          {question && groups.length > 0 && (
            <button type="button" onClick={() => { setOpen(false); window.dispatchEvent(new CustomEvent("kn-help", { detail: { text: q.trim() } })); }}
              className="mt-3 flex w-full items-center gap-3 rounded-[18px] bg-[#0b1a12] px-4 py-3 text-left text-white">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#00c46a] text-[#04120a]"><IconChat className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-semibold">Ask Knotfy this</span><span className="block truncate text-[12px] text-white/65">&ldquo;{q.trim()}&rdquo;</span></span>
              <IconChevron className="h-4 w-4 text-white/50" />
            </button>
          )}
          {groups.map((g) => (
            <section key={g.key} className="mt-3">
              <h3 className="px-2 pb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-muted">{g.label}</h3>
              <ul className="overflow-hidden rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.05),0_1px_2px_rgba(0,0,0,.03)]">
                {g.items.map((it, i) => {
                  const href = resolve(it)!;
                  const on = !it.external && isActive(path, it.href, it.exact);
                  const t = TONES[g.tone];
                  return (
                    <li key={it.href} className={i ? "border-t border-black/[.05]" : ""}>
                      <Link href={href} target={it.external ? "_blank" : undefined} onClick={() => { if (on) setOpen(false); }}
                        className={`group flex items-center gap-3 px-3 py-2.5 transition active:bg-black/[.03] ${on ? "bg-[#f3fbf6]" : ""}`}>
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${t.tile} ${t.ink}`}><it.Icon className="h-[19px] w-[19px]" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-[15px] font-medium leading-tight text-ink">
                            {it.label}
                            {it.ai && <span className="rounded-full bg-[#efeaff] px-1.5 py-px text-[10px] font-semibold text-[#5a3fe0]">AI</span>}
                            {isNew(it.href) && <span className="rounded-full bg-[#00c46a] px-1.5 py-px text-[10px] font-semibold text-[#04120a]">New</span>}
                          </span>
                          <span className="mt-0.5 line-clamp-2 block text-[12.5px] leading-snug text-muted">{it.href === "/dashboard/billing" ? data.planLabel : it.desc}</span>
                        </span>
                        {on ? <span className="h-2 w-2 shrink-0 rounded-full bg-[#00c46a]" aria-label="You're here" /> : <IconChevron className="h-4 w-4 shrink-0 text-black/25" />}
                        <LinkPending />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {!groups.length && (
            <div className="mt-6 rounded-[20px] bg-white px-5 py-6 text-center shadow-[0_0_0_1px_rgba(0,0,0,.05)]">
              <p className="text-[15px] font-semibold text-ink">Nothing called &ldquo;{q}&rdquo;</p>
              <p className="mt-1 text-[13px] text-muted">Ask in your own words and we&apos;ll show you where it is.</p>
              <button type="button" onClick={askHelper} className="mt-4 h-10 rounded-full bg-[#0b1a12] px-4 text-[13.5px] font-semibold text-white">Ask Knotfy</button>
            </div>
          )}
        </nav>

        {/* Help, always one tap away */}
        <div className="shrink-0 border-t border-black/[.06] bg-[#f7f7f4] px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3">
          <button type="button" onClick={askHelper} className="flex w-full items-center gap-3 rounded-[18px] bg-[#0b1a12] px-4 py-3 text-left text-white transition active:scale-[.99]">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#00c46a] text-[#04120a]"><IconChat className="h-[18px] w-[18px]" /></span>
            <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-semibold leading-tight">Need help?</span><span className="block text-[12px] text-white/65">Ask anything in your own words, even Pidgin</span></span>
            <IconChevron className="h-4 w-4 text-white/50" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
