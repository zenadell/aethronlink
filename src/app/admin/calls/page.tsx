import Link from "next/link";
import { randomBytes } from "node:crypto";
import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { featureOn } from "@/lib/features";
import { AGENT_NAME, liveKitConfig } from "@/lib/calls";
import { formatPhone } from "@/lib/phone";
import { CopyButton } from "@/components/admin/copy-button";
import { LineForm, ServerForm } from "@/components/admin/calls-forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Call assistant · Admin" };

/** Is the voice server awake and connected to LiveKit? (Its health check answers 200 only then.) */
async function serverState(url: string): Promise<"online" | "asleep" | "none"> {
  if (!url) return "none";
  try {
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    return r.ok ? "online" : "asleep";
  } catch { return "asleep"; }
}

/**
 * Call assistant setup and health: LiveKit keys, the shared secret, the voice server, the phone line, the
 * switch, and the latest calls across all sellers.
 */
export default async function CallsAdmin() {
  await requireAdmin();
  const lk = liveKitConfig();
  const secretOk = (process.env.VOICE_AGENT_SECRET ?? "").length >= 24;
  const rows = await db.setting.findMany({ where: { key: { in: ["calls:line", "calls:server", "calls:trunk"] } } });
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? "";
  const [state, on, calls, sellersOn] = await Promise.all([
    serverState(get("calls:server")),
    featureOn("callAgent"),
    db.callLog.findMany({ orderBy: { startedAt: "desc" }, take: 20 }),
    db.callAgent.count({ where: { enabled: true } }),
  ]);
  const users = await db.user.findMany({ where: { id: { in: [...new Set(calls.map((c) => c.userId))] } }, select: { id: true, name: true } });
  const fresh = randomBytes(30).toString("base64url");
  const card = "rounded-[24px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]";
  const Dot = ({ ok, warn }: { ok: boolean; warn?: boolean }) => <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${ok ? "bg-[#0a9f5c]" : warn ? "bg-[#f5a524]" : "bg-[#e5484d]"}`} />;
  const checks = [
    { ok: lk.ready, t: "LiveKit keys on Vercel", d: "LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET (LiveKit Cloud → Settings → API keys). Redeploy after adding." },
    { ok: secretOk, t: "Shared secret on Vercel and Render", d: "VOICE_AGENT_SECRET, the same value in both places (at least 24 characters)." },
    { ok: state === "online", warn: state === "asleep", t: state === "online" ? "Voice server is online" : state === "asleep" ? "Voice server isn't answering (asleep, starting, or its keys are wrong)" : "Voice server address not saved yet", d: "Render web service from the voice-agent folder. Its address goes below." },
    { ok: !!get("calls:trunk"), t: get("calls:trunk") ? `Phone line connected: ${formatPhone(get("calls:line"))}` : "Phone line not connected yet", d: "The STN number, connected to LiveKit below." },
    { ok: on, warn: true, t: on ? "Switched on for sellers" : "Off for sellers (only admins see it)", d: "Admin → Features → Call assistant." },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Call assistant</h1>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">Sellers forward missed calls to one shared Knotfy line. The voice server (Gemini Live, through LiveKit) answers as the right business, using the number the network says was dialled, takes the message and emails the seller. {sellersOn} seller{sellersOn === 1 ? "" : "s"} have it switched on.</p>
      </div>

      <section className={card}>
        <p className="text-[15px] font-semibold">Setup</p>
        <ul className="mt-3 space-y-3">
          {checks.map((c) => <li key={c.t} className="flex gap-3"><Dot ok={c.ok} warn={c.warn} /><div><p className="text-[14px] font-medium">{c.t}</p><p className="text-[12.5px] text-muted">{c.d}</p></div></li>)}
        </ul>
        {!secretOk && (
          <div className="mt-4 rounded-[14px] bg-black/[.035] p-3">
            <p className="text-[12.5px] text-muted">A fresh secret you can use (new one each time this page loads):</p>
            <div className="mt-1.5 flex items-center gap-2"><span className="min-w-0 flex-1 truncate font-mono text-[13px]">{fresh}</span><CopyButton text={fresh} label="Copy" className="h-8 rounded-full bg-ink px-3.5 text-[12.5px] font-semibold text-white" /></div>
          </div>
        )}
        <p className="mt-4 text-[12.5px] text-muted">Agent name: <span className="font-mono">{AGENT_NAME}</span> · Seller page: <Link href="/dashboard/calls" className="font-semibold text-brand">/dashboard/calls</Link> · Switch: <Link href="/admin/features" className="font-semibold text-brand">Features</Link></p>
      </section>

      <section className={card}>
        <p className="text-[15px] font-semibold">Voice server address</p>
        <p className="mt-0.5 text-[13px] text-muted">So this page can check it&apos;s awake. Also point a free pinger (cron-job.org) at it every 10 minutes so Render&apos;s free plan never sleeps.</p>
        <ServerForm server={get("calls:server")} />
      </section>

      <section className={card}>
        <p className="text-[15px] font-semibold">Knotfy phone line</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted">Give STN your LiveKit SIP address (LiveKit Cloud → Settings → Project → SIP URI) and ask them to send the number&apos;s calls there. Then connect the number here.</p>
        <LineForm line={get("calls:line")} />
      </section>

      <section className={card}>
        <p className="text-[15px] font-semibold">Latest calls</p>
        {calls.length === 0 ? <p className="mt-2 text-[13.5px] text-muted">No calls yet.</p> : (
          <ul className="mt-2 divide-y divide-black/[.06]">
            {calls.map((c) => (
              <li key={c.id} className="py-2.5 text-[13.5px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{users.find((u) => u.id === c.userId)?.name ?? "?"}</span>
                  <span className="rounded-full bg-black/[.05] px-2 py-0.5 text-[11.5px] font-semibold text-muted">{c.channel === "web" ? "Test" : "Phone"}</span>
                  <span className="text-muted">{c.status === "live" ? "on the line" : `${Math.round(c.seconds / 60 * 10) / 10} min`}</span>
                  <span className="ml-auto text-[12px] text-muted">{c.startedAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })}</span>
                </div>
                {(c.need || c.summary) && <p className="mt-0.5 text-muted">{c.need || c.summary}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
