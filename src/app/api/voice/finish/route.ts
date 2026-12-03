import { NextResponse } from "next/server";
import { z } from "zod";
import { askJSON } from "@/lib/ai";
import { db } from "@/lib/db";
import { voiceAuthorized } from "@/lib/calls";
import { formatPhone } from "@/lib/phone";

/**
 * The call ended: save how long it was and what was said, write a two-line summary (filling in anything
 * save_message missed), then email the seller so they can call back straight away.
 */
const Body = z.object({ callId: z.string().max(40), seconds: z.number().int().min(0).max(7200), transcript: z.string().max(20000).default("") });
const Summary = z.object({
  summary: z.string().describe("One or two plain sentences for the business owner: who called and what they want. Empty if nothing was said."),
  kind: z.enum(["order", "booking", "question", "callback", "other"]),
  callerName: z.string().describe("The caller's name if they gave it, else empty"),
  callerPhone: z.string().describe("A number the caller asked to be reached on, if they gave one, else empty"),
  need: z.string().describe("Under 12 words: what they want"),
  details: z.string().describe("Items, sizes, quantities, dates, times, addresses they mentioned. Empty if none."),
});

export async function POST(req: Request) {
  if (!voiceAuthorized(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { callId, seconds, transcript } = b.data;
  const call = await db.callLog.findUnique({ where: { id: callId } });
  if (!call || call.status !== "live") return NextResponse.json({ ok: true });

  const said = transcript.trim();
  const ai = said.length > 20
    ? await askJSON(Summary, "You summarise phone calls a small business's assistant took. Be accurate; never invent details that weren't said.", said, { name: "call_summary", maxTokens: 600 }).catch(() => null)
    : null;
  const pick = (a: string, b?: string) => (a || b || "").slice(0, 1500);
  const updated = await db.callLog.update({
    where: { id: callId },
    data: {
      seconds, transcript: said, endedAt: new Date(), status: "new",
      summary: (ai?.summary ?? (said ? "" : "The caller hung up without saying anything.")).slice(0, 600),
      kind: call.kind || ai?.kind || "other",
      callerName: pick(call.callerName, ai?.callerName),
      callerPhone: pick(call.callerPhone, ai?.callerPhone),
      need: pick(call.need, ai?.need),
      details: pick(call.details, ai?.details),
    },
  });

  // Tell the seller (real calls only, and only when something was said).
  if (updated.channel === "phone" && said) {
    const user = await db.user.findUnique({ where: { id: updated.userId }, select: { id: true, email: true, name: true, emailTips: true } });
    if (user) {
      const { deliver, appUrl } = await import("@/lib/mail");
      const { esc } = await import("@/lib/mail/template");
      const back = updated.callerPhone || updated.caller;
      const who = updated.callerName || (back ? formatPhone(back) : "A caller");
      await deliver(user, "call_taken", callId, `${who} called: ${updated.need || "new message"}`, {
        preheader: updated.summary || "Your Knotfy assistant answered a call for you.",
        heading: "Your assistant took a call",
        blocks: [
          { type: "p", html: esc(updated.summary || "Someone called while you were busy.") },
          { type: "rows", items: [
            { label: "Name", value: esc(updated.callerName || "Not given") },
            { label: "Call back on", value: esc(back ? formatPhone(back) : "Not given"), mono: true },
            { label: "Wants", value: esc(updated.need || "Not clear") },
            ...(updated.details ? [{ label: "Details", value: esc(updated.details) }] : []),
          ] },
        ],
        cta: { label: "See the call", url: `${appUrl()}/dashboard/calls` },
      }).catch(() => null);
    }
  }
  return NextResponse.json({ ok: true });
}
