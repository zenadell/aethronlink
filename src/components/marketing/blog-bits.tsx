import { SIZES } from "@/lib/posts/sizes";

/** A blog picture: the small copy on phones, the full one on bigger screens, with its space kept so nothing jumps. */
export function BlogImage({ slug, name, alt, sizes, eager, className }: { slug: string; name: string; alt: string; sizes: string; eager?: boolean; className?: string }) {
  const [w, h] = SIZES[`${slug}/${name}`] ?? [1600, 900];
  const src = `/blog/${slug}/${name}`;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${src}.webp`} srcSet={`${src}-800.webp 800w, ${src}.webp ${w}w`} sizes={sizes} width={w} height={h} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" className={className} />;
}
