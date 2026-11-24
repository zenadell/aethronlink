import { Anton, DM_Serif_Display, Playfair_Display } from "next/font/google";
import type { PageFont } from "./page-design";

/** Headline fonts for customised seller pages (self-hosted by Next at build time, only loaded when used). */
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["600", "700"], variable: "--pg-head", display: "swap" });
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--pg-head", display: "swap" });
const dmSerif = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--pg-head", display: "swap" });

export const pageFontClass = (f: PageFont) => (f === "elegant" ? playfair.variable : f === "bold" ? anton.variable : f === "classic" ? dmSerif.variable : "");
