import { NextResponse, type NextRequest } from "next/server";
import { renderEmail, type EmailContent } from "@/lib/mail/template";
import { BRAND_HOST } from "@/lib/brand";
import { welcomeContent } from "@/lib/mail/messages";

/** Local-only gallery of email designs: /api/dev/email?kind=welcome. Disabled in production. */
const SAMPLES: Record<string, EmailContent> = {
  welcome: {
    preheader: "Three steps to your first tracked sale.", heading: "Welcome, Amaka",
    blocks: [
      { type: "p", html: "You're set up. Here's how sellers get their first tracked sale in a day:" },
      { type: "steps", items: [
        { title: "Claim your link", body: `Your own <b>${BRAND_HOST}/yourname</b> that opens your WhatsApp.` },
        { title: "Use a different link in each place", body: "One in your Instagram bio, one on your Status, one on your flyer. Each chat arrives tagged." },
        { title: "Log the sale", body: "Paste the payment alert or a screenshot. AI fills it in, and you see which post earned it." },
      ] },
    ],
    cta: { label: "Open my dashboard", url: "#" },
  },
  first_chat: {
    preheader: "From WhatsApp Status.", heading: "Your first buyer just tapped your link",
    blocks: [
      { type: "big", label: "New chat from WhatsApp Status", value: "ST-K7Q2" },
      { type: "p", html: "Someone tapped your <b>Amaka Bags</b> link and was sent to your WhatsApp. Their message ends with <b>(ref ST-K7Q2)</b>, so you know where they came from." },
    ],
    cta: { label: "See it in your dashboard", url: "#" },
  },
  receipt: {
    preheader: "Thanks!", heading: "Thanks for your payment",
    blocks: [{ type: "big", label: "Paid", value: "₦4,500" }, { type: "rows", items: [{ label: "Plan", value: "Pro · monthly" }, { label: "Active until", value: "16 December 2026" }, { label: "Reference", value: "AL-7Q2K-91XZ", mono: true }] }],
    cta: { label: "View billing", url: "#" },
  },
};

export function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const kind = req.nextUrl.searchParams.get("kind") ?? "welcome";
  const c = kind === "welcome" ? welcomeContent("Amaka Obi") : SAMPLES[kind] ?? SAMPLES.receipt;
  return new NextResponse(renderEmail({ ...c, unsubscribeUrl: req.nextUrl.searchParams.get("tips") ? "#" : undefined }), { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
