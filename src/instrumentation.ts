/**
 * Next.js calls this for any error on the server (pages, server actions, API routes). Knotfy logs it
 * in Admin → Logs with the error code the error page shows ("code 2209225215" → its "digest").
 */
export async function register() {}

export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routePath?: string; routeType?: string; renderSource?: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { log, errInfo } = await import("./lib/syslog");
    const e = err as { digest?: string };
    log("request", "error", `${request.method} ${request.path} crashed`, { code: e?.digest ?? null, route: context.routePath ?? null, kind: context.routeType ?? null, source: context.renderSource ?? null, error: errInfo(err) });
  } catch { /* logging must never make things worse */ }
}
