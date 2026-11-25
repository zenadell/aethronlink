import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/sections";
import { BrandSchema } from "@/components/marketing/brand-schema";
import { PromoPopup } from "@/components/promo-popup";

/**
 * Every public page: one header with real page links, one footer.
 * Nothing here reads cookies or the database, so these pages are prerendered and served
 * straight from Vercel's edge cache: no server or database wait on click.
 * (The header works out "signed in" in the browser.)
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative overflow-x-clip bg-white">
      <BrandSchema />
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
      <PromoPopup where="site" />
    </div>
  );
}
