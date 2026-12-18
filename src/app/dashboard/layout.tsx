import { PromoPopup } from "@/components/promo-popup";
import { ReferToast } from "@/components/refer-toast";
import Link from "next/link";

// AI work (premium posters, image repaints) can take a couple of minutes.
export const maxDuration = 300;
import { getUserId, requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { getUserLinks } from "@/lib/stats";
import { Logo, LinkButton } from "@/components/ui";
import { SideNav, TabBar } from "@/components/nav";
import { LogSaleButton, type ChannelOpt } from "@/components/log-sale";
import { IconLogout, IconPlus } from "@/components/icons";
import { CopyButton } from "@/components/copy";
import { logout } from "../(auth)/actions";
import { fmtMoney } from "@/lib/money";
import { access } from "@/lib/plans";
import { BillingBanner } from "@/components/billing-banner";
import { Flash } from "@/components/flash";
import { FirstRunGate, HideOnBillingFlows } from "@/components/first-run";
import { Suspense } from "react";
import { impersonating } from "@/lib/admin/guard";
import { stopViewing } from "../admin/actions";
import { Avatar } from "@/components/avatar";
import { AssistantDock } from "@/components/assistant/dock";
import { NoticeSheet } from "@/components/notice-sheet";
import { bannerNudge } from "@/lib/banner-nudge";
import { WelcomeGuide } from "@/components/welcome-guide";
import { ProgressNudge } from "@/components/progress-nudge";
import { CommunityPopup } from "@/components/community-popup";
import { JourneyBar } from "@/components/journey-bar";
import { MenuButton, MobileMenu } from "@/components/mobile-menu";
import { seasonFor } from "@/lib/season";
import { StuckHelper } from "@/components/help/stuck-helper";
import { TourRunner } from "@/components/help/tour-runner";
import { helperContext } from "@/lib/helper/context";
import { InstallApp } from "@/components/install-app";
import { resolveJourney } from "@/lib/journey";

/** An unfinished page: the next step as a return pop-up (unless they came from that step's email lately). */
async function nextStep(uid: string, linkId: string, { pageProgress, PROGRESS, guideHref }: typeof import("@/lib/page-progress")) {
  const pr = await pageProgress(linkId).catch(() => null);
  if (!pr?.next) return null;
  const clicked = await db.setting.findUnique({ where: { key: `nudgeclick:${uid}:${pr.next}` } }).catch(() => null);
  if (clicked && Date.now() - new Date(clicked.value).getTime() <= 3 * 864e5) return null;
  const m = PROGRESS[pr.next];
  return { step: pr.next, title: m.title(pr.business), why: m.why, cta: m.cta, href: guideHref(pr.next), done: pr.done, total: pr.total, detail: pr.next === "message" && pr.message ? `Right now buyers send you: \u201c${pr.message.slice(0, 140)}\u201d` : undefined };
}

/** Knotfy's channel and socials: once, for everyone with a page who hasn't tapped Join yet. */
async function joinKnotfy(uid: string, cm: typeof import("@/lib/community")) {
  const [joined, c] = await Promise.all([cm.hasJoined(uid), cm.communityLinks().catch(() => null)]);
  return !joined && c?.whatsapp ? { join: "/api/community/join", isGroup: c.isGroup, socials: c.socials } : null;
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // The user check and the links query don't depend on each other: run them together (one DB wait, not two).
  const uid = await getUserId();
  if (!uid) redirect("/login");
  // Everything that doesn't depend on something else is asked for at the same moment, in two rounds, so the
  // dashboard waits for the database twice instead of a dozen times in a row.
  const [{ noticeEndedGift }, { featureStates, FEATURES }, { launchNow, canEnterEarly }, { money, referralRules }, cm, prog] = await Promise.all([
    import("@/lib/gifts"), import("@/lib/features"), import("@/lib/launch"), import("@/lib/referrals"), import("@/lib/community"), import("@/lib/page-progress"),
  ]);
  const [journey, user, links, viewing, fs, onAt, l] = await Promise.all([
    // A plan given from Admin that has run out: leave the "preview ended" notice and email (once).
    // Asked for Google/Featured before the page was complete: the next step, or send it now it's done.
    Promise.all([noticeEndedGift(uid).catch(() => null), resolveJourney(uid).catch(() => null)]).then((r) => r[1]),
    requireUser(),
    getUserLinks(uid),
    impersonating(),
    featureStates(),
    db.setting.findMany({ where: { key: { endsWith: ":onAt", startsWith: "feature:" } } }).catch(() => []),
    launchNow(),
  ]);
  const refOn = fs.referrals;
  const isAdmin = user.role === "admin";
  // Coming soon: only admins (and an admin viewing as a seller) and invited testers get in before launch.
  if (l.soon && !viewing && !(await canEnterEarly(user))) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#030906] px-6 text-center text-white">
        <div className="max-w-sm">
          <p className="text-[12px] font-semibold uppercase tracking-[.18em] text-[#00c46a]">You&apos;re early</p>
          <h1 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.03em]">Knotfy opens {l.at ? `on ${new Date(l.at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : "soon"}.</h1>
          <p className="mt-3 text-[14.5px] text-white/60">Your account is ready and waiting. We&apos;ll email you the moment the doors open.</p>
          <form action={logout} className="mt-6"><button className="h-11 rounded-full bg-white/10 px-5 text-[14px] font-medium">Sign out</button></form>
        </div>
      </div>
    );
  }
  const main = links[0];
  // Smart helper (Admin → Features): notices when a seller is stuck and walks them through.
  const smart = !viewing && (isAdmin || fs.smartHelp);
  if (main && !viewing && (isAdmin || fs.banner)) await bannerNudge(uid, main.id);
  // Second round: what needs the answers above (the two checks in the first round can also leave a notice).
  const [notice, rules, celebrate, progressFound, community, menuLogo, helpCtx] = await Promise.all([
    // A message from the Knotfy team (e.g. "You've been upgraded to Pro"), shown once.
    // New-feature news ("New: …") waits until the seller has a link; before that, those pages can't be used.
    db.userNotice.findFirst({ where: { userId: uid, readAt: null, ...(links.length ? {} : { NOT: { title: { startsWith: "New: " } } }) }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, body: true, ctaLabel: true, ctaHref: true, image: true } }),
    refOn ? referralRules() : null,
    // Not while we're celebrating a finished page on this visit: the next tip can wait for the next one.
    db.setting.findUnique({ where: { key: `celebrate:${uid}` } }).catch(() => null),
    main && !viewing ? nextStep(uid, main.id, prog) : null,
    main && !viewing ? joinKnotfy(uid, cm) : null,
    // The phone menu's header: their logo, if they've added one.
    main ? db.linkPhoto.findFirst({ where: { linkId: main.id, kind: "logo" }, select: { id: true } }).then((r) => r?.id ?? null).catch(() => null) : null,
    smart ? helperContext(user).catch(() => null) : null,
  ]);
  const topReward = rules ? money(Math.max(...Object.values(rules.reward)), "NGN") : "";
  const celebrating = !!celebrate;
  const progress = celebrating ? null : progressFound;
  const fresh = onAt.filter((r) => Date.now() - new Date(r.value).getTime() < 14 * 864e5).map((r) => r.key.split(":")[1]) as (keyof typeof FEATURES)[];
  const newHrefs = fresh.filter((f) => FEATURES[f] && fs[f]).flatMap((f) => FEATURES[f].routes.map((r) => `${r}|${onAt.find((x) => x.key === `feature:${f}:onAt`)!.value}`));
  const hidden = isAdmin ? [] : (Object.keys(FEATURES) as (keyof typeof FEATURES)[]).filter((f) => !fs[f]).flatMap((f) => [...FEATURES[f].routes]);
  const opts: ChannelOpt[] = links.flatMap((l) => [
    { value: `${l.id}:`, label: `${links.length > 1 ? l.title + " · " : ""}Direct link` },
    ...l.channels.map((c) => ({ value: `${l.id}:${c.id}`, label: `${links.length > 1 ? l.title + " · " : ""}${c.name}` })),
  ]);
  const sym = fmtMoney(0, user.currency).replace(/[\d.,\s]/g, "");
  const acc = access(user);
  // Bookkeeping only: write it after the page is sent so it never slows the dashboard down.
  if (!viewing && (!user.lastSeenAt || Date.now() - user.lastSeenAt.getTime() > 10 * 6e4)) after(() => db.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } }).catch(() => {}));
  const seller = acc.state === "pro";
  // The level they have right now (a given plan counts), not just the one they pay for.
  const tierLabel = { starter: "Starter", pro: "Pro", business: "Business" }[(acc.tier ?? user.tier) as "starter" | "pro" | "business"] ?? "Pro";
  const gifted = !!user.giftEndsAt && user.giftEndsAt.getTime() > Date.now();
  const planLabel = { pro: gifted ? `Trying ${tierLabel}` : `${tierLabel} plan`, trial: `Free trial · ${acc.daysLeft} day${acc.daysLeft === 1 ? "" : "s"} left`, grace: `${tierLabel} · ending`, expired: "Paused · renew to resume", new: "Trial starts with your first link", suspended: "Suspended" }[acc.state];
  const name = user.businessName ?? user.name;
  const host = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/^https?:\/\//, "");
  const planCta = acc.state === "trial" ? "Choose a plan" : acc.state === "grace" || acc.state === "expired" ? "Renew" : null;
  const shield = !main ? null : links.some((l) => l.useBackup) ? "backup" : links.some((l) => l.backupPhone) ? "ready" : "off";


  return (
    <div className="app relative min-h-dvh overflow-x-clip lg:grid lg:grid-cols-[256px_1fr]">
      {viewing && (
        <form action={stopViewing} className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-3 bg-ink px-4 py-2 text-[13px] text-white">
          <span>Admin view: you&apos;re seeing <b>{user.email}</b>&apos;s dashboard. Changes you make are real.</span>
          <button className="rounded-full bg-white px-3 py-1 text-[12.5px] font-semibold text-ink">Back to admin</button>
        </form>
      )}

      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 z-20 hidden h-dvh flex-col border-r border-black/[.06] bg-white px-3.5 py-4 lg:flex">
        <Link href="/dashboard" className="px-2.5 py-1"><Logo size={26} /></Link>

        <Link href="/dashboard/settings" className="mt-5 flex items-center gap-3 rounded-[14px] px-2.5 py-2 transition hover:bg-black/[.035]">
          <Avatar name={name} size={38} ring />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-medium text-ink">{name}</span>
            <span className="block truncate text-[12px] text-muted">{planLabel}</span>
          </span>
        </Link>

        <div className="mt-4 grid gap-2 px-1">
          {links.length > 0 && <span data-tour="sale" className="block"><LogSaleButton channels={opts} currencySymbol={sym} variant="primary" className="!h-10 w-full !text-[13.5px]" /></span>}
          <LinkButton href="/dashboard/links/new" variant="secondary" className="!h-10 w-full !text-[13.5px]"><IconPlus /> New link</LinkButton>
        </div>

        <nav className="mt-5 min-h-0 flex-1 overflow-y-auto pb-3 [scrollbar-width:thin]"><SideNav hide={hidden} fresh={newHrefs} slug={main?.slug ?? null} /></nav>

        <div className="space-y-2 border-t border-black/[.05] px-1 pt-2">
          {shield && (
            <Link href={main ? `/dashboard/links/${main.id}#settings` : "#"} className="flex items-center gap-2.5 rounded-[14px] px-2.5 py-2.5 text-[12.5px] transition hover:bg-black/[.035]">
              <span className={`h-2 w-2 rounded-full ${shield === "ready" ? "bg-[#00c46a]" : shield === "backup" ? "bg-[#f5a524]" : "bg-black/20"}`} />
              <span className="text-ink-2">{shield === "ready" ? "Ban shield on" : shield === "backup" ? "Running on backup number" : "Add a backup number"}</span>
            </Link>
          )}
          <form action={logout}><button className="flex w-full items-center gap-2.5 rounded-[14px] px-2.5 py-2.5 text-[12.5px] text-muted transition hover:bg-black/[.035] hover:text-ink"><IconLogout className="h-4 w-4" /> Sign out</button></form>
        </div>
      </aside>

      <div className="relative z-10 min-w-0 pb-28 lg:pb-12">
        <header className="sticky top-0 z-30 border-b border-black/[.06] bg-[#f7f7f5] lg:bg-[#f7f7f5]/85 lg:backdrop-blur-xl lg:backdrop-saturate-150">
          <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-3 px-4 sm:px-6 lg:h-16 lg:px-10">
            <span className="flex items-center gap-2.5 lg:hidden"><MenuButton /><Link href="/dashboard" aria-label="Knotfy home"><Logo size={24} /></Link></span>
            {main ? (
              <div className="hidden items-center gap-2 lg:flex">
                <span className="relative flex h-2 w-2"><span className="ping-soft absolute inset-0 rounded-full bg-brand" /><span className="relative h-2 w-2 rounded-full bg-brand" /></span>
                <span className="text-[13.5px] text-muted">{host}/<span className="font-medium text-ink">{main.slug}</span></span>
                <CopyButton text={`${process.env.NEXT_PUBLIC_APP_URL}/${main.slug}`} />
              </div>
            ) : <span className="hidden lg:block" />}
            <div className="flex items-center gap-2">
              {!seller && acc.state !== "new" && <Link href="/dashboard/billing" className="hidden h-8 items-center rounded-full bg-white px-3.5 text-[13px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,.08)] transition hover:shadow-[0_0_0_1px_rgba(0,0,0,.16)] sm:flex">{acc.state === "trial" ? "Choose a plan" : "Renew"}</Link>}
              {links.length > 0 && <span data-tour="sale" className="lg:hidden"><LogSaleButton channels={opts} currencySymbol={sym} label="Sale" variant="primary" className="!h-8 !gap-1 !px-3 !text-[13px]" /></span>}
              <Link href="/dashboard/settings" aria-label="Account and settings" className="rounded-full lg:hidden"><Avatar name={name} size={34} ring /></Link>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          <Suspense><Flash /></Suspense>
          <HideOnBillingFlows><BillingBanner user={user} hasLink={links.length > 0} /></HideOnBillingFlows>
          {journey && <JourneyBar j={journey} />}
          <FirstRunGate hasLink={links.length > 0}>{children}</FirstRunGate>
        </main>
        {links.length > 0 && fs.promos && <PromoPopup where="dashboard" />}
        {links.length > 0 && refOn && fs.referrals && <ReferToast text={user.currency === "NGN" || !user.currency ? `Invite sellers, earn up to ${topReward}` : "Invite sellers and get paid"} />}
      </div>
      <TabBar hide={hidden} fresh={newHrefs} />
      <Suspense><MobileMenu data={{ name, planLabel, planCta, slug: main?.slug ?? null, host, logo: menuLogo, hide: hidden, fresh: newHrefs, season: isAdmin || fs.seasonal ? seasonFor() : null }} /></Suspense>
      {smart && <TourRunner />}
      {helpCtx && <Suspense><StuckHelper ctx={helpCtx} /></Suspense>}
      {/* The helper is for everyone, always: many sellers are new to phones and dashboards. */}
      <AssistantDock />
      {!viewing && <NoticeSheet notice={notice} />}
      {!viewing && progress && !journey && <ProgressNudge {...progress} />}
      {!viewing && community && !celebrating && <CommunityPopup links={community} />}
      {!viewing && links.length > 0 && !celebrating && (isAdmin || fs.homeApp) && <Suspense><InstallApp /></Suspense>}
      {!viewing && links.length === 0 && <WelcomeGuide firstName={user.name.split(" ")[0] ?? ""} />}
    </div>
  );
}
