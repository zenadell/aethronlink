// Small, idempotent data fixes run after the schema push on deploy. Never fails the build.
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
try {
  // Channels created before the rebrand.
  const r = await db.channel.updateMany({ where: { name: "AethronLink Explore" }, data: { name: "Knotfy Explore" } });
  if (r.count) console.log(`[data-fixes] renamed ${r.count} Explore channel(s)`);
} catch (e) {
  console.warn("[data-fixes] skipped:", e instanceof Error ? e.message : e);
} finally {
  await db.$disconnect();
}
