import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { workerOk } from "@/lib/films";

export const dynamic = "force-dynamic";
const MAX = 4 * 1024 * 1024; // the small film is about 1-2 MB; Vercel takes up to 4.5 MB per request

/** The worker sends the finished film (body: the mp4) or why it failed (JSON { error }). Needs the worker key. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await workerOk(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const job = await db.filmJob.findUnique({ where: { id }, select: { status: true } });
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if ((req.headers.get("content-type") ?? "").startsWith("video/mp4")) {
    const buf = Buffer.from(await req.arrayBuffer());
    if (!buf.length || buf.length > MAX) return NextResponse.json({ error: "Film too big" }, { status: 413 });
    await db.filmJob.update({ where: { id }, data: { status: "ready", video: buf, error: "" } });
    return NextResponse.json({ ok: true });
  }
  const body = await req.json().catch(() => ({}));
  await db.filmJob.update({ where: { id }, data: { status: "failed", error: String(body?.error ?? "The film could not be made.").slice(0, 300) } });
  return NextResponse.json({ ok: true });
}
