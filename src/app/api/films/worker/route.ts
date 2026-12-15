import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { workerOk } from "@/lib/films";

export const dynamic = "force-dynamic";

/** The film worker (studio/pro/worker.mjs on Tim's Mac) takes the oldest queued film. Needs the worker key. */
export async function GET(req: Request) {
  if (!(await workerOk(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // A film stuck in "working" for 40 minutes means the worker stopped: put it back in the queue.
  await db.filmJob.updateMany({ where: { status: "working", startedAt: { lt: new Date(Date.now() - 40 * 60_000) } }, data: { status: "queued" } });
  for (let i = 0; i < 3; i++) {
    const job = await db.filmJob.findFirst({ where: { status: "queued" }, orderBy: { createdAt: "asc" }, select: { id: true, format: true, brief: true } });
    if (!job) return NextResponse.json({ job: null });
    // claim it only if nobody else did in the meantime
    const won = await db.filmJob.updateMany({ where: { id: job.id, status: "queued" }, data: { status: "working", startedAt: new Date() } });
    if (won.count) return NextResponse.json({ job: { id: job.id, format: job.format, brief: JSON.parse(job.brief) } });
  }
  return NextResponse.json({ job: null });
}
