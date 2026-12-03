"use server";
import { revalidatePath } from "next/cache";
import { RoomAgentDispatch, RoomConfiguration, SipClient } from "livekit-server-sdk";
import { audit, requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { AGENT_NAME, liveKitConfig } from "@/lib/calls";

type Res = { ok?: string; error?: string };
const setting = (key: string, value: string) => db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });

/**
 * Connects Knotfy's shared phone line (e.g. the STN number) to LiveKit: an inbound SIP trunk for the
 * number that passes the forwarding headers through, and a rule that puts each call in its own room
 * with our voice agent. Running it again replaces the old setup.
 */
export async function connectLine(_: Res, fd: FormData): Promise<Res> {
  const admin = await requireAdmin();
  const lk = liveKitConfig();
  if (!lk.ready) return { error: "Add LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET on Vercel first, then redeploy." };
  const raw = String(fd.get("line") ?? "").replace(/[^\d+]/g, "");
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 8) return { error: "Type the line's full number, like 0201 343 1234." };
  const e164 = raw.startsWith("+") ? raw : digits.startsWith("234") ? `+${digits}` : digits.startsWith("0") ? `+234${digits.slice(1)}` : `+${digits}`;
  const numbers = [...new Set([e164, e164.slice(1), `0${e164.replace(/^\+234/, "")}`])];
  const user = String(fd.get("user") ?? "").trim();
  const pass = String(fd.get("pass") ?? "").trim();
  const ips = String(fd.get("ips") ?? "").split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);

  const sip = new SipClient(lk.url.replace(/^wss:/, "https:").replace(/^ws:/, "http:"), lk.apiKey, lk.apiSecret);
  try {
    const old = await db.setting.findMany({ where: { key: { in: ["calls:trunk", "calls:rule"] } } });
    for (const o of old) {
      if (o.key === "calls:rule") await sip.deleteSipDispatchRule(o.value).catch(() => null);
      if (o.key === "calls:trunk") await sip.deleteSipTrunk(o.value).catch(() => null);
    }
    const trunk = await sip.createSipInboundTrunk("Knotfy line", numbers, {
      ...(user && pass ? { authUsername: user, authPassword: pass } : {}),
      ...(ips.length ? { allowedAddresses: ips } : {}),
      // Pass every SIP header to the agent as sip.h.* attributes, and the two that say "where this call was going" by name.
      includeHeaders: 2 as never, // SIP_ALL_HEADERS
      headersToAttributes: { Diversion: "sip.h.diversion", "History-Info": "sip.h.history-info" },
      krispEnabled: true,
    });
    const rule = await sip.createSipDispatchRule({ type: "individual", roomPrefix: "call-" }, {
      name: "Knotfy calls → assistant",
      trunkIds: [trunk.sipTrunkId],
      roomConfig: new RoomConfiguration({ emptyTimeout: 30, agents: [new RoomAgentDispatch({ agentName: AGENT_NAME })] }),
    });
    await Promise.all([setting("calls:line", e164), setting("calls:trunk", trunk.sipTrunkId), setting("calls:rule", rule.sipDispatchRuleId)]);
    await audit(admin.id, "calls.line", null, `${e164}${user ? " (password)" : ""}${ips.length ? ` (${ips.length} IPs)` : ""}`);
    revalidatePath("/admin/calls");
    return { ok: `Connected ${e164}. Calls to it now go to the assistant.` };
  } catch (e) {
    return { error: `LiveKit refused: ${(e as Error).message}`.slice(0, 300) };
  }
}

/** Where the voice server runs (Render), so this page can check it's awake. */
export async function saveServer(_: Res, fd: FormData): Promise<Res> {
  await requireAdmin();
  const url = String(fd.get("server") ?? "").trim().replace(/\/$/, "");
  if (url && !/^https:\/\/[\w.-]+(:\d+)?$/.test(url)) return { error: "Paste the address Render shows, like https://knotfy-voice.onrender.com" };
  await setting("calls:server", url);
  revalidatePath("/admin/calls");
  return { ok: "Saved." };
}
