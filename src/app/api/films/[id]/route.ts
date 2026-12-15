import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";

/** A finished film, for the seller who asked for it (and admins). Answers byte ranges, which phones need to play video. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUserId();
  if (!uid) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const [job, me] = await Promise.all([
    db.filmJob.findUnique({ where: { id }, select: { userId: true, video: true } }),
    db.user.findUnique({ where: { id: uid }, select: { role: true } }),
  ]);
  if (!job?.video || (job.userId !== uid && me?.role !== "admin")) return new Response("Not found", { status: 404 });
  const all = new Uint8Array(job.video), size = all.length;
  const name = new URL(req.url).searchParams.get("download") ? "attachment" : "inline";
  const head = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "Content-Disposition": `${name}; filename="knotfy-film.mp4"` };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (!m || (!m[1] && !m[2])) return new Response(all, { headers: { ...head, "Content-Length": String(size) } });
  let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  let end = m[1] && m[2] ? Number(m[2]) : size - 1;
  end = Math.min(end, size - 1);
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  start = Math.max(0, start);
  return new Response(all.slice(start, end + 1), { status: 206, headers: { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
}
