// DEMO DATA ONLY: creates a clearly-labelled demo account for local development.
// Login: demo.seller@example.com / demo-password-123
// Fresh account (confirmed email, no link yet): new.seller@example.com / demo-password-123
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { customAlphabet } from "nanoid";

const db = new PrismaClient();
const code = customAlphabet("23456789ABCDEFGHJKMNPQRSTUVWXYZ", 4);
const email = "demo.seller@example.com";

await db.user.deleteMany({ where: { email } });
const user = await db.user.create({
  data: { name: "Amaka Demo", email, createdAt: new Date(Date.now() - 240 * 864e5), businessName: "Amaka Bags (demo)", plan: "seller", planInterval: "monthly", planExpiresAt: new Date(Date.now() + 21 * 864e5), emailVerifiedAt: new Date(), signupSource: "instagram", signupCountry: "NG", signupRegion: "LA", signupCity: "Lagos", signupLat: 6.5244, signupLon: 3.3792, passwordHash: await bcrypt.hash("demo-password-123", 11) },
});
const link = await db.link.create({
  data: {
    userId: user.id, slug: "amakabags-demo", title: "Amaka Bags", primaryPhone: "+2348031234567", backupPhone: "+2349021234567",
    message: "Hi! I saw your post and I'd like to order.",
    phoneSince: new Date(Date.now() - 230 * 864e5),
    trustEnabled: true, city: "Lekki, Lagos",
    bio: "Handmade leather bags and totes. Every piece made to order in our Lagos studio.",
    deliveryTime: "1–2 days in Lagos, 3–5 days elsewhere",
    deliveryAreas: "Nationwide via GIG Logistics",
    paymentMethods: "Bank transfer, or pay on delivery in Lagos",
    refundPolicy: "Wrong or damaged item? Full refund or exchange within 3 days of delivery.",
    instagram: "amakabags", tiktok: "amakabags",
    channels: { create: [
      { key: "ig", name: "Instagram bio", prefix: "IG" },
      { key: "status", name: "WhatsApp Status", prefix: "ST" },
      { key: "tt", name: "TikTok", prefix: "TT" },
      { key: "qr", name: "Flyer / QR code", prefix: "QR" },
      { key: "page", name: "Trust page", prefix: "PG" },
    ] },
  },
  include: { channels: true },
});
const ch = Object.fromEntries(link.channels.map((c) => [c.key, c]));
// [channel, chats per day, sale probability, avg order (₦)]
const profile = [[null, 2, 0.1, 18000], [ch.ig, 6, 0.16, 24000], [ch.status, 4, 0.22, 15000], [ch.tt, 9, 0.03, 12000], [ch.qr, 1, 0.3, 30000], [ch.page, 2, 0.28, 26000]];
const apps = { ig: "instagram", tt: "tiktok" };
// Demo buyers: the first twelve are regulars, the last fourteen only bought in the first month (so they show as "gone quiet").
const FIRST = ["Tolu", "Chidi", "Bisi", "Ada", "Femi", "Ngozi", "Kemi", "Ifeanyi", "Zainab", "Seyi", "Halima", "Uche", "Funke", "Emeka", "Bola", "Yemi", "Chioma", "Dayo", "Amina", "Tunde", "Nkechi", "Segun", "Lola", "Ibrahim", "Rita", "Gbenga", "Sade", "Obinna", "Hauwa", "Kunle"];
const LAST = ["Adeyemi", "Okafor", "Kolawole", "Nwosu", "Daramola", "Eze", "Balogun", "Obi", "Musa", "Ogunleye", "Bello", "Nnamdi"];
const NAMES = Array.from({ length: 70 }, (_, i) => `${FIRST[(i * 7) % FIRST.length]} ${LAST[(i * 5 + Math.floor(i / 12)) % LAST.length]}`);
const ITEMS = ["Brown leather tote", "2 mini bags", "Black crossbody", "Laptop tote, 15-inch", "Ankara clutch", "Weekend duffel", "Card holder + mini bag", "Tan bucket bag"];
const AREAS = ["Lekki", "Yaba", "Ikeja", "Abuja", "Port Harcourt", "Ibadan", "Surulere", "Ajah"];
const customers = new Map();
async function buyer(d, amount, at) {
  const pool = d >= 32 ? NAMES.length : NAMES.length - 14;
  const i = Math.random() < 0.3 ? Math.floor(Math.random() * 12) : 12 + Math.floor(Math.random() * (pool - 12));
  const name = NAMES[i], phone = `+23480${String(31000000 + i * 7919).padStart(8, "0")}`;
  let c = customers.get(name);
  if (!c) { c = await db.customer.create({ data: { userId: user.id, name, phone, area: AREAS[i % AREAS.length], orders: 0, spent: 0, firstSaleAt: at, lastSaleAt: at } }); customers.set(name, c); }
  c = await db.customer.update({ where: { id: c.id }, data: { orders: { increment: 1 }, spent: { increment: amount }, lastSaleAt: at > c.lastSaleAt ? at : c.lastSaleAt, firstSaleAt: at < c.firstSaleAt ? at : c.firstSaleAt } });
  customers.set(name, c);
  return c;
}
for (let d = 59; d >= 0; d--) {
  for (const [c, perDay, p, avg] of profile) {
    const n = Math.max(0, Math.round(perDay * (0.6 + Math.random() * 0.8) * (d < 7 ? 1.25 : d >= 30 ? 0.8 : 1)));
    for (let i = 0; i < n; i++) {
      const at = new Date(Date.now() - d * 864e5 - Math.random() * 864e5 * (d === 0 ? 0.4 : 1));
      const h = await db.handoff.create({
        data: { linkId: link.id, channelId: c?.id ?? null, ref: `${c?.prefix ?? "D"}-${code()}`, occurredAt: at, device: "mobile", inApp: c ? apps[c.key] ?? null : null },
      });
      if (Math.random() < p) {
        const amount = Math.round((avg * (0.5 + Math.random())) / 500) * 500 * 100;
        const soldAt = new Date(Math.min(Date.now() - 6e4, at.getTime() + 36e5 * Math.random() * 6));
        const named = Math.random() < 0.7 ? await buyer(d, amount, soldAt) : null;
        await db.sale.create({ data: { linkId: link.id, channelId: c?.id ?? null, handoffId: h.id, amount, currency: "NGN", createdAt: soldAt, customerId: named?.id ?? null, note: named ? `${ITEMS[Math.floor(Math.random() * ITEMS.length)]}, ${named.area}` : null } });
      }
    }
  }
}
console.log("Seeded demo account:", email);

// A brand-new seller: email confirmed, nothing set up yet (to check first-run screens).
await db.user.deleteMany({ where: { email: "new.seller@example.com" } });
await db.user.create({ data: { name: "Tolu New", email: "new.seller@example.com", emailVerifiedAt: new Date(), passwordHash: await bcrypt.hash("demo-password-123", 11) } });
console.log("Seeded fresh account: new.seller@example.com");
await db.$disconnect();
