import { db } from "@/lib/db";

/** Album photos and videos (?poster=1 for a video's first frame). A new upload gets a new id, so it can be cached for ever. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const poster = new URL(req.url).searchParams.has("poster");
  const m = await db.albumMedia.findUnique({ where: { id: (await params).id }, select: { kind: true, data: !poster, poster: poster } });
  const raw = poster ? m?.poster : m?.data;
  if (!m || !raw) return new Response("Not found", { status: 404 });
  const bytes = new Uint8Array(raw);
  const type = m.kind !== "video" || poster ? "image/jpeg" : bytes[0] === 0x1a ? "video/webm" : "video/mp4";
  const head = { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" };
  // iPhones only play a video that can be fetched in pieces.
  const r = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (r && (r[1] || r[2])) {
    const size = bytes.length;
    let start = r[1] ? Number(r[1]) : size - Number(r[2]), end = r[1] && r[2] ? Number(r[2]) : size - 1;
    start = Math.max(0, start); end = Math.min(end, size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new Response(bytes.subarray(start, end + 1), { status: 206, headers: { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(bytes, { headers: { ...head, "Content-Length": String(bytes.length) } });
}
