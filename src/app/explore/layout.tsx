import { notFound } from "next/navigation";
import { featureOn } from "@/lib/features";

/** The public Explore directory, behind its switch in Admin → Features. */
export default async function ExploreLayout({ children }: { children: React.ReactNode }) {
  if (!(await featureOn("explore"))) notFound();
  return children;
}
