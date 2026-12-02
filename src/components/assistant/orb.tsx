import { Mark } from "../ui";

/** The assistant's face: the Knotfy mark, breathing softly; a turning green ring while it thinks. */
export function Orb({ size = 32, thinking = false, className = "" }: { size?: number; thinking?: boolean; className?: string }) {
  return <span className={`kn-orb ${thinking ? "is-thinking" : ""} ${className}`} style={{ width: size, height: size }}><Mark size={size} /></span>;
}
