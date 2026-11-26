import { NewLinkForm } from "@/components/link-form";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "New link · Knotfy" };

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string; slug?: string }> }) {
  const { welcome, slug: asked } = await searchParams;
  // The name they reserved on the waiting list, if they arrived without it in the address.
  let slug = asked;
  if (!slug) {
    const u = await requireUser();
    const w = await db.waitlist.findUnique({ where: { email: u.email.toLowerCase() }, select: { handle: true } }).catch(() => null);
    if (w?.handle && !(await db.link.findUnique({ where: { slug: w.handle }, select: { id: true } }))) slug = w.handle;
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
