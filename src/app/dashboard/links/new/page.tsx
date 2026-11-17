import { NewLinkForm } from "@/components/link-form";

export const metadata = { title: "New link · Knotfy" };

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string; slug?: string }> }) {
  const { welcome, slug } = await searchParams;
  return (
    <div>
      <p className="text-sm text-muted">{welcome ? "Welcome aboard 👋" : "Links"}</p>
      {!welcome && <h1 className="font-display text-gradient mb-8 mt-1 text-[32px] font-semibold leading-tight sm:text-[40px]">Create a link</h1>}
      {welcome && <div className="mt-4" />}
      <NewLinkForm initialSlug={slug} welcome={!!welcome} />
    </div>
  );
}
