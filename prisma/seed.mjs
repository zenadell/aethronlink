// DEMO DATA ONLY: creates a clearly-labelled demo account for local development.
// Login: demo@aethronlink.test / demo-password-123
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { customAlphabet } from "nanoid";

const db = new PrismaClient();
const code = customAlphabet("23456789ABCDEFGHJKMNPQRSTUVWXYZ", 4);
const email = "demo@aethronlink.test";

await db.user.deleteMany({ where: { email } });
const user = await db.user.create({
  data: { name: "Amaka Demo", email, createdAt: new Date(Date.now() - 240 * 864e5), businessName: "Amaka Bags (demo)", passwordHash: await bcrypt.hash("demo-password-123", 11) },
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
        await db.sale.create({ data: { linkId: link.id, channelId: c?.id ?? null, handoffId: h.id, amount, currency: "NGN", createdAt: new Date(at.getTime() + 36e5 * Math.random() * 6) } });
      }
    }
  }
}
console.log("Seeded demo account:", email);
await db.$disconnect();
