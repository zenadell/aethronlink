import { PLATFORMS, type SocialKey } from "@/lib/socials";

/** Simple monochrome glyphs in a tinted circle. Recognisable, light, and consistent across platforms. */
const GLYPH: Record<SocialKey, React.ReactNode> = {
  instagram: <><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.6" /><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none" /></>,
  tiktok: <path d="M14 4v9.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.4 2.6 2.1 4.2 4.5 4.4" />,
  x: <path d="M5 5l14 14M19 5L5 19" />,
  facebook: <path d="M14.5 8H16V5h-2a3.5 3.5 0 0 0-3.5 3.5V11H8v3h2.5v6h3v-6H16l.5-3h-3V9a1 1 0 0 1 1-1z" />,
  youtube: <><rect x="3" y="6" width="18" height="12" rx="4" /><path d="M10.5 9.5v5l4.2-2.5z" fill="currentColor" stroke="none" /></>,
  snapchat: <path d="M12 4c2.8 0 4.5 2.1 4.5 4.6v2.2l1.6-.4c.6 0 .8.7.3 1-.6.4-1.5.7-1.9 1 .5 1.6 1.7 2.7 3 3.2-.3.6-1.4.8-2.3.9-.2.6-.3 1-.6 1-.8 0-1.6-.4-2.7.2-.8.5-1.4 1.3-2.2 1.3s-1.4-.8-2.2-1.3c-1.1-.6-1.9-.2-2.7-.2-.3 0-.4-.4-.6-1-.9-.1-2-.3-2.3-.9 1.3-.5 2.5-1.6 3-3.2-.4-.3-1.3-.6-1.9-1-.5-.3-.3-1 .3-1l1.6.4V8.6C7.5 6.1 9.2 4 12 4z" />,
  linkedin: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 10.5V16M8 8v.01M11.5 16v-3.2a2 2 0 0 1 4 0V16M11.5 10.5V16" /></>,
  threads: <path d="M16.5 10.5c-.4-2.5-2.1-3.8-4.4-3.8-3 0-4.8 2.3-4.8 5.3s1.8 5.3 4.9 5.3c2.4 0 4.6-1.4 4.6-3.8 0-2.1-1.8-3.1-4-3.1-1.7 0-2.9.8-2.9 2 0 1.1 1 1.8 2.3 1.8 2 0 3-1.6 3-4.2" />,
  telegram: <path d="M20 5L3.5 11.4c-.6.2-.6 1 0 1.2l4 1.4 1.5 4.6c.2.5.8.6 1.1.2l2.2-2.4 4.2 3.1c.4.3 1 .1 1.1-.4L20.6 5.7c.1-.5-.3-.9-.6-.7zM8 14l9-6.5-7 7.4" />,
  wachannel: <><path d="M4.5 19.5l1.2-3.6A7.7 7.7 0 1 1 8.6 18.6z" /><path d="M9 10.2h6M9 13.2h4" /></>,
  wagroup: <><path d="M4.5 19.5l1.2-3.6A7.7 7.7 0 1 1 8.6 18.6z" /><circle cx="10" cy="11" r="1.4" /><circle cx="14.2" cy="11" r="1.4" /></>,
  website: <><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.2 2.3 3.2 5 3.2 8s-1 5.7-3.2 8c-2.2-2.3-3.2-5-3.2-8s1-5.7 3.2-8z" /></>,
};

export function SocialIcon({ p, size = 36 }: { p: SocialKey; size?: number }) {
  const c = PLATFORMS[p].color;
  return (
    <span className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: `${c}14`, color: c === "#f7c600" ? "#b38f00" : c }}>
      <svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{GLYPH[p]}</svg>
    </span>
  );
}

/** The bare glyph, in the current text colour (the banner page's quiet icon row). */
export function SocialGlyph({ p, size = 21 }: { p: SocialKey; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{GLYPH[p]}</svg>;
}
