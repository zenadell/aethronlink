import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/sections";
import { BrandSchema } from "@/components/marketing/brand-schema";
import { PromoPopup } from "@/components/promo-popup";
import { SiteHelper } from "@/components/marketing/site-helper";
import { LaunchPage } from "@/components/launch/launch-page";
import { launchState } from "@/lib/launch";
import { after } from "next/server";

/**
 * Every public page: one header with real page links, one footer.
 * Nothing here reads cookies or the database, so these pages are prerendered and served
 * straight from Vercel's edge cache: no server or database wait on click.
 * (The header works out "signed in" in the browser.)
 */
// Re-checked every minute (and right away when admin changes it), so the countdown can open the site by itself.
export const revalidate = 60;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const launch = await launchState();
  if (launch.soon) return <LaunchPage at={launch.at} perk={launch.perk} />;
  // For three days after launch, each page refresh (about once a minute) also sends any "we're live" emails still waiting.
  const since = launch.at ? Date.now() - new Date(launch.at).getTime() : -1;
  if (since >= 0 && since < 3 * 864e5) after(async () => { const { launchTick } = await import("@/lib/launch-mail"); await launchTick(25).catch(() => null); });
  return (
    <div className="relative overflow-x-clip bg-white">
      <BrandSchema />
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
      <PromoPopup where="site" />
      <SiteHelper />
    </div>
  );
}
