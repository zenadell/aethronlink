import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkLogToken } from "@/lib/log-access";

export const dynamic = "force-dynamic";

/**
 * The operations log as JSON, newest first. For signed-in admins (Admin → Logs), or with the private
 * read-only link from that page (?token=…). Filters: job, area, level, since (ISO time), limit (≤500).
 * Add &format=text for plain readable lines.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  let allowed = await checkLogToken(sp.get("token"));
  if (!allowed) {
    const uid = await getUserId().catch(() => null);
    const u = uid ? await db.user.findUnique({ where: { id: uid }, select: { role: true } }) : null;
    allowed = u?.role === "admin";
  }
  if (!allowed) return new Response("Not found", { status: 404 });

  const since = sp.get("since") ? new Date(sp.get("since")!) : null;
  const rows = await db.sysLog.findMany({
    where: {
      ...(sp.get("job") ? { jobId: sp.get("job")! } : {}),
      ...(sp.get("area") ? { area: sp.get("area")! } : {}),
      ...(sp.get("level") === "problems" ? { level: { in: ["warn", "error"] } } : sp.get("level") ? { level: sp.get("level")! } : {}),
      ...(since && !Number.isNaN(since.getTime()) ? { at: { gt: since } } : {}),
    },
    orderBy: { at: "desc" },
    take: Math.min(500, Math.max(1, Number(sp.get("limit")) || 200)),
  });
  const headers = { "Cache-Control": "no-store" };
  if (sp.get("format") === "text") {
    const text = rows.map((r) => `${r.at.toISOString()} ${r.level.toUpperCase().padEnd(5)} [${r.area}${r.jobId ? `:${r.jobId.slice(-6)}` : ""}] ${r.message}${r.ms != null ? ` (${r.ms} ms)` : ""}${r.detail ? `  ${r.detail}` : ""}`).join("\n");
    return new Response(text || "(no log lines)", { headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  }
  return Response.json(rows.map((r) => ({ at: r.at, level: r.level, area: r.area, jobId: r.jobId, message: r.message, ms: r.ms, detail: r.detail ? safeParse(r.detail) : null })), { headers });
}

const safeParse = (s: string) => { try { return JSON.parse(s); } catch { return s; } };
