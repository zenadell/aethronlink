import { NewLinkForm } from "@/components/link-form";
import { GuidedSetup } from "@/components/guided-setup";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "New link · Knotfy" };

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string; slug?: string; classic?: string }> }) {
  const { welcome, slug: asked, classic } = await searchParams;
  const u = await requireUser();
  // The name they reserved on the waiting list, if they arrived without it in the address.
  let slug = asked;
  if (!slug) {
    const w = await db.waitlist.findUnique({ where: { email: u.email.toLowerCase() }, select: { handle: true } }).catch(() => null);
    if (w?.handle && !(await db.link.findUnique({ where: { slug: w.handle }, select: { id: true } }))) slug = w.handle;
  }
  // A seller's first page: the guided, one-question-at-a-time setup (the full form is one tap away).
  const first = !classic && (await db.link.count({ where: { userId: u.id } })) === 0;
  if (first) {
    const country = (u.signupCountry ?? "NG").toUpperCase();
    return <GuidedSetup initialSlug={slug} defaultCountry={/^[A-Z]{2}$/.test(country) ? country : "NG"} currency={u.currency} firstName={u.name.split(" ")[0] ?? ""} />;
  }
  return (
    <div>
      <p className="text-sm text-muted">{welcome ? "Welcome aboard 👋" : "Links"}</p>
      {!welcome && <h1 className="font-display text-gradient mb-8 mt-1 text-[32px] font-semibold leading-tight sm:text-[40px]">Create a link</h1>}
      {welcome && <div className="mt-4" />}
      <NewLinkForm initialSlug={slug} welcome={!!welcome} />
    </div>
  );
}
