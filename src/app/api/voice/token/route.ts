import { NextResponse } from "next/server";
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import { requireUser } from "@/lib/auth";
import { featureFor } from "@/lib/features";
import { AGENT_NAME, liveKitConfig } from "@/lib/calls";

/**
 * "Test my assistant": a 10-minute pass for the seller to talk to their own assistant from the browser.
 * The room asks for our agent, and names the seller in the dispatch metadata (signed by our LiveKit key,
 * so the voice server can trust it).
 */
export async function POST() {
  const user = await requireUser();
  if (!(await featureFor("callAgent", user))) return NextResponse.json({ error: "Not available yet." }, { status: 404 });
  const lk = liveKitConfig();
  if (!lk.ready) return NextResponse.json({ error: "The call assistant isn't connected yet. Knotfy is setting it up." }, { status: 503 });
  const room = `test-${user.id}-${Date.now().toString(36)}`;
  const at = new AccessToken(lk.apiKey, lk.apiSecret, { identity: `seller-${user.id}`, name: user.name, ttl: 600 });
  at.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: false });
  at.roomConfig = new RoomConfiguration({
    emptyTimeout: 60,
    agents: [new RoomAgentDispatch({ agentName: AGENT_NAME, metadata: JSON.stringify({ mode: "web", userId: user.id }) })],
  });
  return NextResponse.json({ url: lk.url, token: await at.toJwt(), room });
}
