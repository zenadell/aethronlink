import { redirect } from "next/navigation";
import { pendingUser } from "@/lib/auth";
import { VerifyPanel } from "@/components/verify-panel";

export const metadata = { title: "Check your email · Knotfy", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Where to open the inbox in one tap, for the common providers. */
function inboxFor(email: string): { label: string; url: string } | null {
  const d = email.split("@")[1]?.toLowerCase() ?? "";
  if (d === "gmail.com" || d === "googlemail.com") return { label: "Open Gmail", url: "https://mail.google.com/mail/u/0/#search/knotfy" };
  if (/^(outlook|hotmail|live|msn)\./.test(d)) return { label: "Open Outlook", url: "https://outlook.live.com/mail/0/" };
  if (/^yahoo\./.test(d) || d === "ymail.com") return { label: "Open Yahoo Mail", url: "https://mail.yahoo.com/" };
  if (d === "icloud.com" || d === "me.com") return { label: "Open iCloud Mail", url: "https://www.icloud.com/mail" };
  return null;
}

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const user = await pendingUser();
  if (!user) redirect("/login");
  if (user.emailVerifiedAt) redirect("/dashboard");
  const { expired } = await searchParams;
  return <VerifyPanel email={user.email} name={user.name.split(" ")[0] ?? ""} inbox={inboxFor(user.email)} expired={!!expired} />;
}
