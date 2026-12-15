import type { ComponentType } from "react";
import { IconBio, IconCall, IconCard, IconChart, IconCoins, IconCommunity, IconEye, IconGear, IconGift, IconHome, IconLink, IconMegaphone, IconPhone, IconProfile, IconSpark, IconUsers } from "./icons";

/**
 * One map of the whole seller dashboard, grouped the way sellers think about their business. The phone
 * menu and the laptop sidebar both read it, so they always match. Every item says, in plain words, what
 * it's for: sellers shouldn't have to guess what "Promote" or "Links" means.
 */
export type NavItem = { href: string; label: string; desc: string; Icon: ComponentType<{ className?: string }>; exact?: boolean; ai?: boolean; external?: boolean; keywords?: string };
export type NavGroup = { key: string; label: string; tone: "green" | "amber" | "violet" | "slate"; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  { key: "page", label: "Your page", tone: "green", items: [
    { href: "/dashboard", label: "Home", desc: "Chats, sales and your next step", Icon: IconHome, exact: true, keywords: "overview dashboard start money" },
    { href: "/dashboard/profile", label: "Profile", desc: "Photos, prices and description", Icon: IconProfile, keywords: "page logo cover picture photo products price name description instagram tiktok facebook socials city delivery payment refund promises edit google reviews motto category" },
    { href: "/dashboard/links", label: "Links", desc: "A link for each place you post", Icon: IconLink, keywords: "qr channel whatsapp number phone backup ban status tracked message new link" },
    { href: "/dashboard/bio-link", label: "Put my link in my bio", desc: "Step by step for Instagram and TikTok", Icon: IconBio, keywords: "bio instagram tiktok share copy" },
    { href: "@mypage", label: "See my page", desc: "Open it the way buyers see it", Icon: IconEye, external: true, keywords: "preview view public" },
  ] },
  { key: "sell", label: "Selling", tone: "amber", items: [
    { href: "/dashboard/sales", label: "Sales", desc: "Log a sale and see what you made", Icon: IconCoins, keywords: "money revenue log order sold income paid" },
    { href: "/dashboard/verify", label: "Get verified", desc: "The Knotfy verified badge on your page", Icon: IconProfile, keywords: "verify verified badge tick trust blue check kyc id" },
    { href: "/dashboard/calls", label: "Call assistant", desc: "Answers your calls when you're busy", Icon: IconCall, ai: true, keywords: "call phone missed answer receptionist voice agent assistant orders busy" },
    { href: "/dashboard/customers", label: "Customers", desc: "Everyone who bought from you", Icon: IconUsers, keywords: "buyers people contacts" },
    { href: "/dashboard/report", label: "Weekly report", desc: "What sold, and from which post", Icon: IconChart, keywords: "stats numbers week email" },
  ] },
  { key: "grow", label: "Grow", tone: "violet", items: [
    { href: "/dashboard/promote", label: "Promote", desc: "Get seen by more buyers", Icon: IconMegaphone, keywords: "featured explore boost ads advert google visibility customers reach more buyers" },
    { href: "/dashboard/films", label: "Ad films", desc: "A short ad film of your shop", Icon: IconSpark, ai: true, keywords: "video film ad advert reel tiktok status motion clip" },
    { href: "/dashboard/studio", label: "Your agent", desc: "Writes your posts and captions", Icon: IconSpark, ai: true, keywords: "ai poster flyer design caption post status studio write" },
    { href: "/dashboard/referrals", label: "Refer & earn", desc: "Invite sellers, get paid", Icon: IconGift, keywords: "invite referral earn money friends" },
    { href: "/dashboard/community", label: "Knotfy community", desc: "Tips and updates on WhatsApp", Icon: IconCommunity, keywords: "channel group whatsapp follow socials" },
  ] },
  { key: "account", label: "Account", tone: "slate", items: [
    { href: "/dashboard/billing", label: "Plan & billing", desc: "Your plan, renewals and receipts", Icon: IconCard, keywords: "pay subscribe upgrade pro business starter trial renew price" },
    { href: "/dashboard/settings", label: "Settings", desc: "Name, email and password", Icon: IconGear, keywords: "account password email profile notifications" },
    { href: "/dashboard/app", label: "Get the Knotfy app", desc: "Knotfy on your home screen", Icon: IconPhone, keywords: "install home screen app download" },
  ] },
];

export const TONES: Record<NavGroup["tone"], { tile: string; ink: string }> = {
  green: { tile: "bg-[#e3f8ec]", ink: "text-[#0a8f52]" },
  amber: { tile: "bg-[#fff1da]", ink: "text-[#b26b00]" },
  violet: { tile: "bg-[#efeaff]", ink: "text-[#6a4ae6]" },
  slate: { tile: "bg-[#eef0f1]", ink: "text-[#4f5559]" },
};

export const isActive = (path: string, href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(`${href}/`));
