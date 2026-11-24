import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { db } from "./db";

/**
 * Knotfy's own operations log, readable in Admin → Logs (and through a private read-only link).
 * Every AI job writes its steps here: which model and key (last 4 characters only), how long each
 * call took, retries, and the exact error. Server crashes are logged with their error code.
 * Writes never throw and never slow the work down.
 */

type Level = "info" | "warn" | "error";
const job = new AsyncLocalStorage<{ jobId: string }>();

/** Runs work with a job id, so every log line inside it (Gemini calls, painting…) is grouped. */
export const withJob = <T>(jobId: string, fn: () => Promise<T>) => job.run({ jobId }, fn);
export const currentJob = () => job.getStore()?.jobId ?? "";

const clean = (v: unknown) => {
  try {
    return JSON.stringify(v, (_k, x) => (typeof x === "string" && x.length > 600 ? `${x.slice(0, 600)}…` : x)).slice(0, 4000);
  } catch { return ""; }
};

export function log(area: string, level: Level, message: string, detail?: Record<string, unknown>, ms?: number) {
  const jobId = currentJob();
  const line = `[${area}${jobId ? `:${jobId.slice(-6)}` : ""}] ${message}${ms != null ? ` (${ms} ms)` : ""}`;
  if (level === "error") console.error(line, detail ?? ""); else if (level === "warn") console.warn(line, detail ?? ""); else console.log(line);
  void db.sysLog.create({ data: { area, level, message: message.slice(0, 300), jobId, detail: detail ? clean(detail) : "", ms: ms == null ? null : Math.round(ms) } }).catch(() => null);
}

/** Error details worth keeping: status code, message, and the first lines of the stack. */
export const errInfo = (e: unknown) => {
  const x = e as { status?: number; message?: string; stack?: string; code?: string };
  return { status: x?.status ?? null, code: x?.code ?? null, message: String(x?.message ?? e).slice(0, 500), stack: (x?.stack ?? "").split("\n").slice(1, 5).join(" | ").slice(0, 600) };
};

/** Times a step: logs "… started" and "… ok" or "… failed" with how long it took. */
export async function step<T>(area: string, name: string, fn: () => Promise<T>, detail?: Record<string, unknown>): Promise<T> {
  const t = Date.now();
  try {
    const out = await fn();
    log(area, "info", `${name} ok`, detail, Date.now() - t);
    return out;
  } catch (e) {
    log(area, "error", `${name} failed`, { ...detail, error: errInfo(e) }, Date.now() - t);
    throw e;
  }
}
