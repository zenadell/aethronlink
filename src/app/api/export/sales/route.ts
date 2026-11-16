import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { limitsFor } from "@/lib/plans";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  // Quote, and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET() {
  const uid = await getUserId();
  if (!uid) return new NextResponse("Unauthorized", { status: 401 });
  const user = await db.user.findUniqueOrThrow({ where: { id: uid } });
  if (!limitsFor(user).csv) return NextResponse.redirect(new URL("/dashboard/billing", process.env.NEXT_PUBLIC_APP_URL));
  const sales = await db.sale.findMany({
    where: { link: { userId: uid } }, orderBy: { createdAt: "desc" },
    include: { channel: true, handoff: { select: { ref: true } }, link: { select: { title: true, slug: true } } },
  });
  const rows = [["date", "link", "channel", "ref", "amount", "currency", "note"].join(",")].concat(
    sales.map((s) => [s.createdAt.toISOString(), s.link.title, s.channel?.name ?? "Direct link", s.handoff?.ref ?? "", (s.amount / 100).toFixed(2), s.currency, s.note ?? ""].map(cell).join(",")),
  );
  return new NextResponse(rows.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="aethronlink-sales-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
