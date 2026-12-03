"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { logStuck } from "@/app/dashboard/help-actions";
import { startTour, TOURS, type TourKey } from "@/lib/tours";
import { openMenu } from "../mobile-menu";
import { Orb } from "../assistant/orb";
import type { HelperContext } from "@/lib/helper/context";

/**
 * Smart helper: notices when a seller seems stuck and offers the right help at that moment.
 * Signals (all on the phone, no AI cost, nothing they type is read):
 *   idle     – a while on a task page without doing anything
 *   wander   – going back and forth between the same few pages
 *   errors   – the same kind of error showing up again
 *   rage     – quick taps on something that doesn't respond
 *   search   – searched the menu and found nothing (from the menu)
 *   newuser  – new and their page hasn't moved
 * Quiet rules: never while typing, never over another pop-up or the chat or a walk-through, at most once
 * every 10 minutes (longer after "Not now"), and "Don't show these" switches it off for them.
 */
type Kind = "idle" | "wander" | "errors" | "rage" | "search" | "newuser";
type Option = { label: string; sub?: string; icon: "tour" | "ask" | "go" | "menu"; act: () => void; outcome: "tour" | "asked" | "went" };
type Prompt = { kind: Kind; title: string; line: string; options: Option[] };

const TASK_PAGES = ["/dashboard/profile", "/dashboard/links", "/dashboard/billing", "/dashboard/bio-link", "/dashboard/promote", "/dashboard/sales", "/dashboard/fix"];
const GAP_MIN = 10 * 6e4;
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };

const ask = (text: string) => window.dispatchEvent(new CustomEvent("kn-help", { detail: { text } }));
const TOUR_FOR: Record<string, TourKey> = { logo: "logo", photos: "photos", products: "products", bio: "bio", city: "city", category: "category", social: "social" };

export function StuckHelper({ ctx }: { ctx: HelperContext }) {
  const path = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  const s = useRef({ lastAct: Date.now(), pageAt: Date.now(), navs: [] as { p: string; t: number }[], errors: [] as number[], taps: [] as { x: number; y: number; t: number }[] });

  // ── what to offer, for this page and this moment ──
  const build = useCallback((kind: Kind, detail = ""): Prompt => {
    const o: Option[] = [];
    const tour = (k: TourKey, label: string, sub?: string): Option => ({ label, sub, icon: "tour", outcome: "tour", act: () => startTour(k) });
    const q = (label: string, text = label, sub?: string): Option => ({ label, sub, icon: "ask", outcome: "asked", act: () => ask(text) });
    const go = (label: string, href: string, sub?: string): Option => ({ label, sub, icon: "go", outcome: "went", act: () => router.push(href) });
    const missing = ctx.missing.filter((m) => TOUR_FOR[m.key]);
    if (kind === "search" && detail) o.push(q(`Find “${detail}” for me`, `Where do I find ${detail} on Knotfy?`));
    if (!ctx.hasPage) o.push(go("Create my page with me", "/dashboard/links/new", "2 minutes, step by step"));
    else if (path === "/dashboard/profile") {
      for (const m of missing.slice(0, 2)) o.push(tour(TOUR_FOR[m.key], m.label, "Show me where to tap"));
      if (ctx.missing.some((m) => m.key === "bio")) o.push(q("Write my description for me", "Write my business description for me and save it"));
      if (!missing.length) o.push(tour("share", "Put my link in my bio", "So every post sends you buyers"));
    } else if (path.startsWith("/dashboard/links") || path === "/dashboard/bio-link") {
      o.push(tour("share", "Put my link in my bio", "Copy it and paste it, step by step"));
      o.push(q("What are these links for?", "What are Knotfy links for, and how do I use them?"));
    } else if (path === "/dashboard/billing") {
      o.push(q("Which plan is right for me?", "Which Knotfy plan is right for me, in simple words?"));
      o.push(q("How do I pay?", "How do I pay for a Knotfy plan?"));
    } else if (path === "/dashboard/sales") {
      o.push(tour("sale", "How do I log a sale?", "Takes 5 seconds"));
      o.push(q("Why should I log sales?", "Why should I log my sales on Knotfy?"));
    } else if (path === "/dashboard/promote") {
      o.push(q("How do I get more buyers?", "How do I get more buyers with Knotfy?"));
    } else if (path === "/dashboard" && (kind === "newuser" || missing.length)) {
      o.push(tour("setup", "Set up my page with me", "A short walk-through, about 2 minutes"));
      o.push(q("What should I do next?", "What should I do next on Knotfy?"));
    }
    if (o.length < 3) o.push(q("What should I do next?", "What should I do next on Knotfy?"));
    if (o.length < 3) o.push({ label: "Find something", sub: "Everything in one menu", icon: "menu", outcome: "went", act: () => openMenu() });
    const uniq = o.filter((x, i) => o.findIndex((y) => y.label === x.label) === i).slice(0, 3);
    const lines: Record<Kind, [string, string]> = {
      idle: ["Need a hand?", "Taking a while? I can show you exactly where to tap."],
      wander: ["Looking for something?", "Tell me what you need and I'll take you straight there."],
      errors: ["Something not working?", "Let's sort it out together. It's usually one small thing."],
      rage: ["That didn't respond?", "Let me help. Here's what you can do on this page."],
      search: ["Couldn't find it?", "I can find it for you, or answer it in your own words."],
      newuser: [`Welcome, ${ctx.first}`, ctx.hasPage ? "Let's make your page ready for buyers together. It takes about 2 minutes." : "Let's create your page together. It takes about 2 minutes."],
    };
    return { kind, title: lines[kind][0], line: lines[kind][1], options: uniq };
  }, [ctx, path, router]);

  const canShow = useCallback(() => {
    if (get("kn-help-mute")) return false;
    if (Date.now() - Number(get("kn-help-last") ?? 0) < GAP_MIN * Math.min(4, 1 + Number(get("kn-help-nope") ?? 0))) return false;
    if (Date.now() - s.current.pageAt < 15000) return false; // let them land first
    if (document.visibilityState !== "visible") return false;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
    if (document.querySelector('[role="dialog"]')) return false; // a pop-up, the menu, the chat or a walk-through is open
    try { if (sessionStorage.getItem("kn-tour")) return false; } catch {}
    return true;
  }, []);

  const fire = useCallback((kind: Kind, detail = "") => {
    if (prompt || !canShow()) return;
    const p = build(kind, detail);
    if (!p.options.length) return;
    set("kn-help-last", String(Date.now()));
    setLeaving(false); setPrompt(p);
    void logStuck(kind, path, "shown", detail).catch(() => null);
  }, [prompt, canShow, build, path]);

  // ── signals ──
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const st = s.current;
    st.pageAt = Date.now(); st.lastAct = Date.now();
    st.navs = [...st.navs.filter((n) => Date.now() - n.t < 90000), { p: path, t: Date.now() }];
    const recent = st.navs;
    if (recent.length >= 5 && new Set(recent.map((n) => n.p)).size <= 3) { st.navs = []; setTimeout(() => fire("wander"), 1500); }
    setPrompt(null);
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const st = s.current;
    const interactive = (el: Element | null) => !!el?.closest("a,button,input,textarea,select,label,summary,[role=button],[contenteditable=true]");
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (interactive(t)) { st.lastAct = Date.now(); st.taps = []; return; }
      const now = Date.now();
      st.taps = [...st.taps.filter((p) => now - p.t < 1200 && Math.hypot(p.x - e.clientX, p.y - e.clientY) < 40), { x: e.clientX, y: e.clientY, t: now }];
      if (st.taps.length >= 3) { st.taps = []; fire("rage"); }
    };
    const onKey = () => { st.lastAct = Date.now(); };
    const onSearchMiss = (e: Event) => fire("search", ((e as CustomEvent<{ q?: string }>).detail?.q ?? "").slice(0, 60));
    // The same kind of error appearing again (alert boxes the app shows on failures).
    const mo = new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) {
        if (!(n instanceof HTMLElement)) continue;
        const alerts = n.matches?.('[role="alert"]') ? [n] : [...n.querySelectorAll?.('[role="alert"]') ?? []];
        if (alerts.length) {
          const now = Date.now();
          st.errors = [...st.errors.filter((t) => now - t < 120000), now];
          if (st.errors.length >= 2) { st.errors = []; setTimeout(() => fire("errors"), 800); }
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("kn-search-miss", onSearchMiss);
    // Idle on a task page, or new and not moving on Home.
    const tick = setInterval(() => {
      const idle = Date.now() - st.lastAct;
      const onTask = TASK_PAGES.some((p) => path.startsWith(p));
      if (onTask && idle > 45000) { st.lastAct = Date.now(); fire("idle"); }
      else if (path === "/dashboard" && ctx.newUser && (ctx.missing.length > 0 || !ctx.hasPage) && idle > 30000) { st.lastAct = Date.now(); fire("newuser"); }
    }, 5000);
    return () => { mo.disconnect(); window.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onKey); window.removeEventListener("kn-search-miss", onSearchMiss); clearInterval(tick); };
  }, [fire, path, ctx]);

  // Links from announcements and win-back emails: ?help=setup starts the right walk-through.
  useEffect(() => {
    const h = params.get("help");
    if (!h) return;
    const u = new URL(window.location.href); u.searchParams.delete("help");
    window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    if (h === "setup") { if (ctx.hasPage) startTour("setup"); else router.push("/dashboard/links/new"); }
    else if (h in TOURS) startTour(h as TourKey);
    else if (h === "chat") ask("");
  }, [params, ctx.hasPage, router]);

  const close = (outcome: "dismissed" | "muted" | "tour" | "asked" | "went") => {
    if (prompt) void logStuck(prompt.kind, path, outcome).catch(() => null);
    if (outcome === "dismissed") set("kn-help-nope", String(Number(get("kn-help-nope") ?? 0) + 1));
    if (outcome === "muted") set("kn-help-mute", "1");
    if (outcome !== "dismissed" && outcome !== "muted") set("kn-help-nope", "0");
    setLeaving(true);
    setTimeout(() => { setPrompt(null); setLeaving(false); }, 220);
  };

  if (!mounted || !prompt) return null;
  return createPortal(
    <div className={`fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-[78] mx-auto max-w-[400px] transition-all duration-200 lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0 lg:w-[380px] ${leaving ? "translate-y-3 opacity-0" : ""}`}>
      <section role="dialog" aria-label={prompt.title} className="kn-helper-in overflow-hidden rounded-[26px] bg-white/95 shadow-[0_28px_70px_-24px_rgba(6,30,18,.45),0_0_0_1px_rgba(17,24,20,.06)] backdrop-blur-xl">
        <div className="flex items-start gap-3 px-4 pt-4">
          <span className="kn-helper-orb mt-0.5 shrink-0 rounded-full"><Orb size={38} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-semibold leading-tight tracking-[-0.01em] text-ink">{prompt.title}</p>
            <p className="mt-0.5 text-[13.5px] leading-snug text-muted">{prompt.line}</p>
          </div>
          <button type="button" onClick={() => close("dismissed")} aria-label="Close" className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-black/[.05]">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <ul className="mt-3 space-y-1.5 px-3">
          {prompt.options.map((op) => (
            <li key={op.label}>
              <button type="button" onClick={() => { close(op.outcome); setTimeout(op.act, 120); }}
                className="group flex w-full items-center gap-3 rounded-[16px] bg-[#f4f6f4] px-3 py-2.5 text-left transition hover:bg-[#ebf5ef] active:scale-[.99]">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[11px] ${op.icon === "tour" ? "bg-[#0b1a12] text-[#5ee39a]" : op.icon === "ask" ? "bg-[#e3f8ec] text-[#0a8f52]" : "bg-white text-ink shadow-[0_0_0_1px_rgba(0,0,0,.06)]"}`}>
                  {op.icon === "tour" ? <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
                    : op.icon === "ask" ? <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.9A8 8 0 1 1 21 12z" /></svg>
                    : <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M4 12h16M4 17h10" /></svg>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-medium leading-tight text-ink">{op.label}</span>
                  {op.sub && <span className="mt-0.5 block text-[12px] text-muted">{op.sub}</span>}
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-black/25 transition group-hover:translate-x-0.5"><path d="M9 6l6 6-6 6" /></svg>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center justify-between px-4 pb-3.5 pt-1.5 text-[12.5px]">
          <button type="button" onClick={() => { close("asked"); setTimeout(() => ask(""), 120); }} className="font-medium text-[#0a8f52]">Ask in my own words</button>
          <span className="flex gap-3 text-muted">
            <button type="button" onClick={() => close("dismissed")}>Not now</button>
            <button type="button" onClick={() => close("muted")}>Don&apos;t show these</button>
          </span>
        </div>
      </section>
    </div>,
    document.body,
  );
}
