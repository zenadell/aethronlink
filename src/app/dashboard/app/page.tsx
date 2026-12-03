import type { Metadata } from "next";
import { AppGuide } from "./guide";

export const metadata: Metadata = { title: "Get the Knotfy app" };

/** Always-there help for putting Knotfy on the home screen (also linked from the pop-up and Settings). */
export default function AppPage() {
  return <AppGuide />;
}
