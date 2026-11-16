import type { NextRequest } from "next/server";
import { handleRedirect } from "@/lib/redirect";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  return handleRedirect(req, (await params).slug);
}
