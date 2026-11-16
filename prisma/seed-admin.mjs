// DEMO DATA ONLY (local): ~90 fake accounts so the admin dashboard has something to show.
// All emails end in @example.test. Run after seed.mjs: node prisma/seed-admin.mjs
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const DAY = 864e5, now = Date.now();
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const weighted = (pairs) => { const t = pairs.reduce((a, [, w]) => a + w, 0); let r = Math.random() * t; for (const [v, w] of pairs) { if ((r -= w) < 0) return v; } return pairs[0][0]; };

await db.user.deleteMany({ where: { email: { endsWith: "@seed.example.test" } } });
await db.trialClaim.deleteMany({ where: { phone: { startsWith: "+234700" } } });

const CITIES = [["Lagos", "LA", 6.5244, 3.3792, 30], ["Abuja", "FC", 9.0765, 7.3986, 14], ["Port Harcourt", "RI", 4.8156, 7.0498, 8], ["Ibadan", "OY", 7.3775, 3.947, 7], ["Kano", "KN", 12.0022, 8.592, 5], ["Enugu", "EN", 6.4584, 7.5464, 6], ["Benin City", "ED", 6.335, 5.6037, 5], ["Kaduna", "KD", 10.5105, 7.4165, 3], ["Owerri", "IM", 5.4836, 7.0333, 3], ["Abeokuta", "OG", 7.1475, 3.3619, 3], ["Jos", "PL", 9.8965, 8.8583, 2], ["Uyo", "AK", 5.0377, 7.9128, 2], ["Calabar", "CR", 4.9757, 8.3417, 2], ["Ilorin", "KW", 8.4966, 4.5426, 2], ["Warri", "DE", 5.5167, 5.75, 2]];
const ABROAD = [["London", "GB", 51.5072, -0.1276], ["Accra", "GH", 5.6037, -0.187], ["Houston", "US", 29.76, -95.37]];
const SOURCES = [["instagram", 35], ["whatsapp", 25], ["tiktok", 18], ["google", 8], ["facebook", 6], ["direct", 6], ["aethronlink", 2]];
const FIRST = ["Tolu", "Chidi", "Bisi", "Ada", "Femi", "Ngozi", "Kemi", "Ifeanyi", "Zainab", "Seyi", "Halima", "Uche", "Funke", "Emeka", "Bola", "Yemi", "Chioma", "Dayo", "Amina", "Tunde"];
const BIZ = [["fashion", "Closet"], ["beauty", "Glow"], ["hair", "Hair Hub"], ["food", "Kitchen"], ["gadgets", "Gadgets"], ["home", "Interiors"], ["shortlets", "Shortlets"], ["property", "Homes"], ["services", "Studio"], ["events", "Events"]];

for (let i = 0; i < 90; i++) {
  const created = new Date(now - Math.pow(Math.random(), 1.3) * 90 * DAY);
  const abroad = Math.random() < 0.05;
  const c = abroad ? pick(ABROAD) : weighted(CITIES.map((x) => [x, x[4]]));
  const [city, region, lat, lon] = abroad ? [c[0], null, c[2], c[3]] : c;
  const first = pick(FIRST), [cat, word] = pick(BIZ);
  const fate = weighted([["pro", 28], ["trial", 22], ["expired", 32], ["new", 12], ["grace", 6]]);
  const trialEnd = new Date(created.getTime() + 7 * DAY);
  const data = {
    name: `${first} Demo`, email: `user${i}@seed.example.test`, businessName: `${first}'s ${word}`, createdAt: created, emailVerifiedAt: created,
    signupSource: weighted(SOURCES), signupCountry: abroad ? c[1] : "NG", signupRegion: region, signupCity: city, signupLat: lat, signupLon: lon,
    signupDevice: Math.random() < 0.88 ? "mobile" : "desktop", lastSeenAt: new Date(Math.min(now, created.getTime() + Math.random() * 40 * DAY)),
    trialEndsAt: fate === "new" ? null : fate === "trial" ? new Date(now + (1 + Math.random() * 6) * DAY) : trialEnd,
    ...(fate === "pro" ? { plan: "seller", planInterval: weighted([["monthly", 70], ["weekly", 18], ["annually", 12]]), planExpiresAt: new Date(now + (2 + Math.random() * 28) * DAY), autoRenew: Math.random() < 0.6 } : {}),
    ...(fate === "grace" ? { plan: "seller", planInterval: "monthly", planExpiresAt: new Date(now - Math.random() * 2 * DAY) } : {}),
  };
  const u = await db.user.create({ data });
  if (fate === "trial" && data.createdAt < new Date(now - 7 * DAY)) await db.user.update({ where: { id: u.id }, data: { createdAt: new Date(now - Math.random() * 6 * DAY) } });
  if (fate === "pro" || fate === "grace") {
    const n = 1 + Math.floor(Math.random() * 3);
    for (let p = 0; p < n; p++) await db.payment.create({ data: { userId: u.id, reference: `seed_${u.id}_${p}`, amount: data.planInterval === "weekly" ? 150000 : data.planInterval === "annually" ? 4500000 : 450000, interval: data.planInterval ?? "monthly", recurring: !!data.autoRenew, paidAt: new Date(Math.min(now, trialEnd.getTime() + p * 30 * DAY + Math.random() * 3 * DAY)) } });
  }
  if (fate === "new") continue;
  const phone = `+234700${String(1000000 + i).slice(-7)}`;
  await db.trialClaim.create({ data: { phone, userId: u.id, claimedAt: created } });
  const listing = fate === "pro" ? weighted([["approved", 60], ["pending", 15], ["none", 25]]) : fate === "trial" ? weighted([["pending", 30], ["none", 70]]) : "none";
  const link = await db.link.create({ data: {
    userId: u.id, slug: `seed-${first.toLowerCase()}-${i}`, title: data.businessName, primaryPhone: phone, phoneSince: created, createdAt: created,
    trustEnabled: listing !== "none" || Math.random() < 0.4, city, category: cat, listing,
    bio: `${data.businessName}: quality ${cat} with fast delivery in ${city}.`, deliveryAreas: `${city} and nationwide`, deliveryTime: "1–3 days", paymentMethods: "Bank transfer", refundPolicy: "Exchange within 3 days.",
    channels: { create: [{ key: "ig", name: "Instagram bio", prefix: "IG" }, { key: "status", name: "WhatsApp Status", prefix: "ST" }, ...(listing === "approved" ? [{ key: "explore", name: "AethronLink Explore", prefix: "EX" }] : [])] },
  }, include: { channels: true } });
  const chats = fate === "pro" ? 10 + Math.floor(Math.random() * 120) : Math.floor(Math.random() * 20);
  await db.handoff.createMany({ data: Array.from({ length: chats }, (_, k) => ({ linkId: link.id, channelId: pick(link.channels).id, ref: `SD-${i}-${k}-${Math.random().toString(36).slice(2, 6)}`, occurredAt: new Date(Math.max(created.getTime(), now - Math.random() * 30 * DAY)), device: "mobile", city })) });
  if (fate === "pro" && Math.random() < 0.3) {
    const status = pick(["queued", "live", "completed"]), total = pick([500000, 1000000, 2500000]);
    await db.boost.create({ data: { userId: u.id, linkId: link.id, total, adSpend: Math.round(total * 0.85), days: pick([3, 7, 14]), cities: city, audience: "Women 22-40", headline: `${data.businessName}, ${city}`, caption: `New in at ${data.businessName}. Delivery across ${city}.\nTap to chat on WhatsApp 👇`, status, reference: `seed_boost_${i}`, paidAt: new Date(now - Math.random() * 20 * DAY), startedAt: status !== "queued" ? new Date(now - 5 * DAY) : null } });
  }
  if (Math.random() < 0.04) await db.report.create({ data: { linkId: link.id, reason: pick(["Didn't deliver", "Fake product", "Rude seller"]), details: "Paid but no delivery after 2 weeks.", contact: "" } });
}
console.log("Seeded 90 demo accounts for the admin dashboard.");
await db.$disconnect();
