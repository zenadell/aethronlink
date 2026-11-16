import { NewLinkForm } from "@/components/link-form";

export const metadata = { title: "New link · AethronLink" };

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string; slug?: string }> }) {
  const { welcome, slug } = await searchParams;
  return (
    <div>
      <p className="text-sm text-muted">{welcome ? "Welcome aboard 👋" : "Links"}</p>
      <h1 className="font-display mb-8 mt-1 text-[28px] font-semibold sm:text-[32px]">{welcome ? "Let’s claim your link" : "Create a link"}</h1>
      <NewLinkForm initialSlug={slug} />
    </div>
  );
}
