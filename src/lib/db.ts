import { PrismaClient } from "@prisma/client";

// Preview images are stored as bytes on Link; leave them out of every query unless asked for
// (the /api/preview route selects them explicitly), so redirects and dashboards stay fast.
const make = () => new PrismaClient({ omit: { link: { previewImage: true }, linkPhoto: { data: true } } });

const g = globalThis as unknown as { prisma?: ReturnType<typeof make> };
export const db = g.prisma ?? make();
if (process.env.NODE_ENV !== "production") g.prisma = db;
