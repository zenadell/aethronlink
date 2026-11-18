import { getUserId } from "@/lib/auth";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/sections";

/** Every public page: one header with real page links, one footer. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const signedIn = !!(await getUserId());
  return (
    <div className="relative overflow-x-clip bg-white">
      <SiteHeader signedIn={signedIn} />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
