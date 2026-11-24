import { getUserId } from "@/lib/auth";
import { log } from "@/lib/syslog";

/** Error pages in the browser report here, so crashes the server never saw still show in Admin → Logs. */
const recent = new Map<string, number>();

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { message?: string; code?: string; path?: string; stack?: string } | null;
  if (!body) return new Response(null, { status: 204 });
  const uid = await getUserId().catch(() => null);
  // At most one report per visitor per 10 seconds (an error page can re-render).
  const key = `${uid ?? req.headers.get("x-forwarded-for") ?? "?"}`;
  if (Date.now() - (recent.get(key) ?? 0) < 10_000) return new Response(null, { status: 204 });
  recent.set(key, Date.now());
  log("browser", "error", `error page shown on ${String(body.path ?? "?").slice(0, 120)}`, { code: body.code ?? null, message: String(body.message ?? "").slice(0, 400), stack: String(body.stack ?? "").slice(0, 600), user: uid ? uid.slice(-6) : null });
  return new Response(null, { status: 204 });
}
