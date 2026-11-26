import { requireAdmin } from "@/lib/admin/guard";
import { launchNow } from "@/lib/launch";
import { testerInviteEmail, waitlistJoinedEmail, waitlistLiveEmail, waitlistNameEmail, waitlistReminderEmail } from "@/lib/mail/waitlist";

export const dynamic = "force-dynamic";

/** Admin preview of the waiting-list emails: ?kind=joined|name|live|tester */
export async function GET(req: Request) {
  await requireAdmin();
  const kind = new URL(req.url).searchParams.get("kind") ?? "joined";
  const at = (await launchNow()).at;
  const m = kind === "reminder" ? waitlistReminderEmail({ position: 12, code: "preview", handle: "", launchAt: new Date(Date.now() + 8 * 36e5).toISOString() })
    : kind === "name" ? waitlistNameEmail({ position: 12, code: "preview", handle: "amakabags", launchAt: at })
    : kind === "live" ? waitlistLiveEmail({ email: "amaka@example.com", handle: "amakabags" })
    : kind === "tester" ? testerInviteEmail("friend@example.com")
    : waitlistJoinedEmail({ position: 12, code: "preview", handle: "", launchAt: at });
  return new Response(m.html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
