import "server-only";
import { db } from "../db";
import { profileReadiness } from "../google-fast";

/** What the smart helper knows about a seller's situation (no private content): their page and what's missing. */
export type HelperContext = { hasPage: boolean; newUser: boolean; missing: { key: string; label: string }[]; first: string };

export async function helperContext(user: { id: string; name: string; createdAt: Date }): Promise<HelperContext> {
  const link = await db.link.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { id: true } });
  const missing = link ? (await profileReadiness(link.id).catch(() => [])).filter((r) => !r.done).map((r) => ({ key: r.key, label: r.label })) : [];
  return { hasPage: !!link, newUser: Date.now() - user.createdAt.getTime() < 14 * 864e5, missing, first: user.name.split(" ")[0] || "there" };
}
