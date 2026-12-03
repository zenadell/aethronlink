import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { featureFor } from "@/lib/features";
import { briefing, businessName, minutesUsed, readSip, sellerFor, voiceAuthorized } from "@/lib/calls";
import { log } from "@/lib/syslog";

/**
 * The voice server asks: who is this call for? Phone calls: we read the forwarding headers and match the
 * seller's saved number. Dashboard tests: the seller is named in the (server-signed) job metadata. Once the
 * assistant has asked a caller which business they wanted, it calls again with `userId` from /find.
 */
const Body = z.object({
  mode: z.enum(["phone", "web"]),
  attributes: z.record(z.string(), z.string()).default({}),
  userId: z.string().max(40).default(""),
  picked: z.boolean().default(false), // userId came from /find (the caller named the business)
});

export async function POST(req: Request) {
  if (!voiceAuthorized(req)) return NextResponse.json({ ok: false, reason: "auth" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ ok: false, reason: "bad" }, { status: 400 });
  const { mode, attributes, picked } = b.data;
  const sip = mode === "phone" ? readSip(attributes) : { caller: "", line: "", forwarded: [] as string[] };

  let userId = b.data.userId;
  if (mode === "phone" && !userId) {
    if (sip.forwarded.length) {
      const hit = await db.callAgent.findFirst({ where: { phoneKey: { in: sip.forwarded } }, select: { userId: true } });
      userId = hit?.userId ?? "";
    }
    if (!userId) {
      log("voice", "warn", "call: could not tell which seller it was for", { line: sip.line, forwarded: sip.forwarded, headers: Object.keys(attributes).filter((k) => k.startsWith("sip.h.")) });
      return NextResponse.json({ ok: false, reason: "unknown", caller: sip.caller });
    }
  }
  if (!userId) return NextResponse.json({ ok: false, reason: "unknown" });

  const s = await sellerFor(userId);
  if (!s) return NextResponse.json({ ok: false, reason: "unknown" });
  const name = businessName(s);
  const u = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  const allowed = u ? await featureFor("callAgent", u) : false;
  if (!allowed || (mode === "phone" && !s.agent?.enabled)) return NextResponse.json({ ok: false, reason: "off", business: name });
  if (mode === "phone" && s.agent && (await minutesUsed(userId)) >= s.agent.minutesCap) return NextResponse.json({ ok: false, reason: "cap", business: name });

  const call = await db.callLog.create({ data: { userId, channel: mode, caller: sip.caller.slice(0, 40) }, select: { id: true } });
  log("voice", "info", `call started for ${name}`, { mode, picked, forwarded: sip.forwarded.length });
  return NextResponse.json({
    ok: true,
    callId: call.id,
    business: name,
    instructions: briefing(s, { test: mode === "web" }),
    voice: s.agent?.voice || "Kore",
    maxSeconds: mode === "web" ? 300 : 360,
  });
}
