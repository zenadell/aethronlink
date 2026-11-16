import "server-only";
import { db } from "./db";
import { fmtMoney } from "./money";

export type ReportChannel = { key: string; name: string; chats: number; sales: number; revenue: number; prevRevenue: number; prevChats: number };
export type Insight = { tone: "good" | "warn" | "info"; title: string; body: string };

const DAY = 864e5;

function pct(now: number, prev: number) {
  if (!prev) return now ? null : 0;
  return Math.round(((now - prev) / prev) * 100);
}

/** Last 7 full days ending now, compared with the 7 days before. Everything is computed from logged data only. */
export async function buildReport(userId: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const end = new Date();
  const start = new Date(end.getTime() - 7 * DAY);
  const prevStart = new Date(end.getTime() - 14 * DAY);
  const links = await db.link.findMany({ where: { userId }, include: { channels: true } });
  const ids = links.map((l) => l.id);
  const [hand, sales] = await Promise.all([
    db.handoff.findMany({ where: { linkId: { in: ids }, isBot: false, occurredAt: { gte: prevStart } }, select: { linkId: true, channelId: true, occurredAt: true } }),
    db.sale.findMany({ where: { linkId: { in: ids }, createdAt: { gte: prevStart } }, select: { linkId: true, channelId: true, createdAt: true, amount: true, handoffId: true } }),
  ]);

  const map = new Map<string, ReportChannel>();
  for (const l of links) {
    map.set(`${l.id}:`, { key: `${l.id}:`, name: links.length > 1 ? `${l.title} · Direct` : "Direct link", chats: 0, sales: 0, revenue: 0, prevRevenue: 0, prevChats: 0 });
    for (const c of l.channels) map.set(c.id, { key: c.id, name: c.name, chats: 0, sales: 0, revenue: 0, prevRevenue: 0, prevChats: 0 });
  }
  const k = (x: { linkId: string; channelId: string | null }) => x.channelId ?? `${x.linkId}:`;
  for (const h of hand) {
    const r = map.get(k(h)); if (!r) continue;
    if (h.occurredAt >= start) r.chats++; else r.prevChats++;
  }
  for (const s of sales) {
    const r = map.get(k(s)); if (!r) continue;
    if (s.createdAt >= start) { r.sales++; r.revenue += s.amount; } else r.prevRevenue += s.amount;
  }
  const channels = [...map.values()].filter((c) => c.chats || c.sales || c.prevRevenue || c.prevChats).sort((a, b) => b.revenue - a.revenue || b.chats - a.chats);

  const cur = { chats: 0, sales: 0, revenue: 0 }, prev = { chats: 0, sales: 0, revenue: 0 };
  for (const h of hand) (h.occurredAt >= start ? cur : prev).chats++;
  for (const s of sales) { const t = s.createdAt >= start ? cur : prev; t.sales++; t.revenue += s.amount; }

  // Daily revenue for the sparkline
  const daily = Array.from({ length: 7 }, (_, i) => ({ date: new Date(start.getTime() + i * DAY), revenue: 0, chats: 0 }));
  for (const s of sales) if (s.createdAt >= start) daily[Math.min(6, Math.floor((s.createdAt.getTime() - start.getTime()) / DAY))].revenue += s.amount;
  for (const h of hand) if (h.occurredAt >= start) daily[Math.min(6, Math.floor((h.occurredAt.getTime() - start.getTime()) / DAY))].chats++;
  const bestDay = daily.reduce((a, b) => (b.revenue > a.revenue ? b : a), daily[0]);

  // Insights: plain rules over real numbers, never invented.
  const c = user.currency, insights: Insight[] = [];
  const eligible = channels.filter((x) => x.chats >= 5);
  const byValue = [...eligible].sort((a, b) => b.revenue / b.chats - a.revenue / a.chats);
  if (byValue.length >= 2 && byValue[0].revenue > 0) {
    const top = byValue[0], low = byValue[byValue.length - 1];
    const topV = top.revenue / top.chats, lowV = low.revenue / low.chats;
    insights.push({
      tone: "good",
      title: `${top.name} is your best channel`,
      body: lowV > 0
        ? `Each chat from ${top.name} was worth ${fmtMoney(topV, c)}, ${(topV / lowV).toFixed(1)}× more than ${low.name} (${fmtMoney(lowV, c)}). Post there first this week.`
        : `Each chat from ${top.name} was worth ${fmtMoney(topV, c)}. ${low.name} sent ${low.chats} chats with no logged sales.`,
    });
  }
  const leaky = channels.find((x) => x.chats >= 15 && x.sales === 0);
  if (leaky) insights.push({ tone: "warn", title: `${leaky.chats} chats from ${leaky.name}, no sales`, body: `Either those sales weren't logged, or the people coming from ${leaky.name} aren't buying. Check the ref codes in this week's chats. If they really didn't buy, try putting the price in that post.` });
  const unmatched = sales.filter((s) => s.createdAt >= start && !s.handoffId).length;
  if (cur.sales >= 4 && unmatched / cur.sales > 0.4) insights.push({ tone: "info", title: "Paste the buyer's message when you log", body: `${unmatched} of ${cur.sales} sales were logged without a ref code. Pasting the buyer's first message credits the right channel automatically and makes this report more accurate.` });
  if (cur.chats >= 10 && cur.sales === 0) insights.push({ tone: "warn", title: "No sales logged this week", body: `You had ${cur.chats} chats but logged no sales. The report can only tell you what's working once you log what sold.` });
  if (links.length && links.every((l) => !l.backupPhone)) insights.push({ tone: "info", title: "Your link isn't ban-proof yet", body: "Add a backup number on your link page. If WhatsApp restricts your main number, one tap keeps every link and QR code working." });
  if (links.length && !links.some((l) => l.trustEnabled)) insights.push({ tone: "info", title: "Publish your trust page", body: "Buyers are more willing to pay first when they can see your delivery and refund terms. It takes two minutes." });

  return {
    user, start, end, channels, daily, insights: insights.slice(0, 4),
    totals: cur, prev,
    delta: { revenue: pct(cur.revenue, prev.revenue), chats: pct(cur.chats, prev.chats), sales: pct(cur.sales, prev.sales) },
    bestDay: bestDay.revenue > 0 ? bestDay : null,
    primaryPhone: links[0]?.primaryPhone ?? null,
  };
}

export type Report = Awaited<ReturnType<typeof buildReport>>;

const range = (r: Report) => `${r.start.toLocaleDateString("en", { day: "numeric", month: "short" })} – ${r.end.toLocaleDateString("en", { day: "numeric", month: "short" })}`;
const arrow = (d: number | null) => (d === null ? "new" : d >= 0 ? `↑${d}%` : `↓${Math.abs(d)}%`);

/** Plain-text version for WhatsApp / copy. Uses WhatsApp's *bold* markup. */
export function reportText(r: Report) {
  const c = r.user.currency;
  const lines = [
    `*AethronLink weekly report* (${range(r)})`,
    ``,
    `💰 Revenue: *${fmtMoney(r.totals.revenue, c)}* (${arrow(r.delta.revenue)} vs last week)`,
    `🧾 Sales: ${r.totals.sales} · 💬 Chats: ${r.totals.chats}`,
    ``,
    `*By channel*`,
    ...r.channels.slice(0, 5).map((ch, i) => `${i + 1}. ${ch.name}: ${fmtMoney(ch.revenue, c)} from ${ch.chats} chats`),
  ];
  if (r.insights[0]) lines.push(``, `👉 ${r.insights[0].body}`);
  return lines.join("\n");
}

export function reportEmailHtml(r: Report, appUrl: string) {
  const c = r.user.currency;
  const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);
  const max = Math.max(1, ...r.channels.map((x) => x.revenue));
  const rows = r.channels.slice(0, 6).map((ch) => `
    <tr><td style="padding:10px 0;font-size:14px;color:#0b110e">${esc(ch.name)}<div style="height:6px;border-radius:3px;background:#efeee8;margin-top:6px"><div style="height:6px;border-radius:3px;background:#0e5e4b;width:${Math.round((ch.revenue / max) * 100)}%"></div></div></td>
    <td style="padding:10px 0 10px 16px;text-align:right;font-size:14px;color:#6a746e;white-space:nowrap">${ch.chats} chats</td>
    <td style="padding:10px 0 10px 16px;text-align:right;font-size:14px;font-weight:600;color:#0b110e;white-space:nowrap">${fmtMoney(ch.revenue, c)}</td></tr>`).join("");
  const ins = r.insights.map((i) => `<div style="margin-top:12px;padding:14px 16px;border-radius:12px;background:${i.tone === "good" ? "#e3efe9" : i.tone === "warn" ? "#fbefdf" : "#efeee8"}"><div style="font-weight:600;font-size:14px;color:#0b110e">${esc(i.title)}</div><div style="margin-top:4px;font-size:14px;line-height:1.5;color:#2e3833">${esc(i.body)}</div></div>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f6f5f1;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 16px">
  <div style="font-size:13px;color:#6a746e">AethronLink · ${range(r)}</div>
  <div style="margin-top:16px;background:#0b110e;border-radius:20px;padding:28px">
    <div style="font-size:13px;color:rgba(255,255,255,.6)">Revenue this week</div>
    <div style="font-size:40px;font-weight:700;letter-spacing:-1px;color:#d4f25a;margin-top:6px">${fmtMoney(r.totals.revenue, c)}</div>
    <div style="font-size:14px;color:rgba(255,255,255,.6);margin-top:6px">${arrow(r.delta.revenue)} vs last week · ${r.totals.sales} sales · ${r.totals.chats} chats</div>
  </div>
  <div style="margin-top:16px;background:#fff;border:1px solid #e4e2da;border-radius:20px;padding:20px 24px">
    <div style="font-weight:600;font-size:16px;color:#0b110e">Where the money came from</div>
    <table style="width:100%;border-collapse:collapse;margin-top:6px">${rows}</table>
  </div>
  ${ins ? `<div style="margin-top:16px">${ins}</div>` : ""}
  <a href="${appUrl}/dashboard/report" style="display:block;margin-top:20px;text-align:center;background:#0b110e;color:#fff;text-decoration:none;font-weight:600;padding:14px;border-radius:999px">Open full report</a>
  <div style="margin-top:20px;font-size:12px;color:#9aa19c;text-align:center">Revenue counts sales you logged. <a href="${appUrl}/dashboard/report" style="color:#9aa19c">Turn off weekly emails</a></div>
</div></body></html>`;
}
