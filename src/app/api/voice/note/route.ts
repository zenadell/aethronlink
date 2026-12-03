import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { voiceAuthorized } from "@/lib/calls";

/** The assistant files what the caller wants as soon as it knows (so nothing is lost if the line drops). */
const Body = z.object({
  callId: z.string().max(40),
  kind: z.string().max(20).default("other"),
  callerName: z.string().max(80).default(""),
  callerPhone: z.string().max(40).default(""),
  need: z.string().max(300).default(""),
  details: z.string().max(1500).default(""),
});

export async function POST(req: Request) {
  if (!voiceAuthorized(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { callId, ...d } = b.data;
  const kind = ["order", "booking", "question", "callback", "other"].includes(d.kind) ? d.kind : "other";
  await db.callLog.update({ where: { id: callId }, data: { ...d, kind } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
