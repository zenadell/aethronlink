import type { Metadata } from "next";
import { AppGuide } from "./guide";
import { gate } from "@/lib/features";

export const metadata: Metadata = { title: "Get the Knotfy app" };

/** Always-there help for putting Knotfy on the home screen (also linked from the pop-up and Settings). */
export default async function AppPage() {
  await gate("homeApp");
  return <AppGuide />;
}
