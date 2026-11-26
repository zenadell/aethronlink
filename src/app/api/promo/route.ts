import { NextResponse, type NextRequest } from "next/server";
import { livePromo } from "@/lib/promos";

export const dynamic = "force-dynamic";

/** The pop-up to show now (or null). Public pages are static, so they ask for it from the browser. */
export async function GET(req: NextRequest) {
  const { featureOn } = await import("@/lib/features");
  if (!(await featureOn("promos"))) return NextResponse.json(null);
  const where = req.nextUrl.searchParams.get("where") === "dashboard" ? "dashboard" : "site";
  return NextResponse.json(await livePromo(where), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
