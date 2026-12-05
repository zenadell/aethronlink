import { getTrustPage } from "@/lib/trust";

/**
 * "Save contact" on a seller's page: a contact card (vCard) with the seller's business name, their WhatsApp
 * number and their Knotfy page, so a buyer can find them again in their phone's contacts.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const t = await getTrustPage((await params).slug);
  if (!t || t.link.user.suspendedAt) return new Response("Not found", { status: 404 });
  const app = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
  const name = esc(t.link.title);
  const card = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${name}`,
    `N:;${name};;;`,
    `ORG:${name}`,
    `TEL;TYPE=CELL:${t.link.primaryPhone}`,
    `URL:${app}/p/${t.link.slug}`,
    t.link.city ? `ADR;TYPE=WORK:;;;${esc(t.link.city)};;;` : "",
    `NOTE:${esc(`Found on Knotfy: ${app.replace(/^https?:\/\//, "")}/p/${t.link.slug}`)}`,
    "END:VCARD",
  ].filter(Boolean).join("\r\n");
  const file = t.link.title.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "contact";
  return new Response(card, {
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${file}.vcf"`,
      "Cache-Control": "public, max-age=300",
      "X-Robots-Tag": "noindex",
    },
  });
}
