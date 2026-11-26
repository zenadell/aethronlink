import { LaunchPage } from "@/components/launch/launch-page";
import { launchNow } from "@/lib/launch";

export const dynamic = "force-dynamic";
export const metadata = { title: "Knotfy · Launching soon", robots: { index: false } };

/** Always shows the launch page (for previewing it, even while Knotfy is open). */
export default async function LaunchPreview() {
  const l = await launchNow();
  return <LaunchPage at={l.at} perk={l.perk} />;
}
