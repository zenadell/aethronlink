import { NextResponse } from "next/server";
import { launchTick } from "@/lib/launch-mail";

export const dynamic = "force-dynamic";

/** The launch page calls this on load and when the countdown ends, so emails go out on time. Safe to call any number of times. */
export async function POST() {
  const { after } = await import("next/server");
  after(() => launchTick(25).catch(() => null));
  return new NextResponse(null, { status: 202 });
}
