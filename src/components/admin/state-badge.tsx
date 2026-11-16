import type { AccessState } from "@/lib/plans";

const S: Record<AccessState, [string, string]> = {
  pro: ["Pro", "bg-brand-soft text-brand-ink"], trial: ["Trial", "bg-[#eef5ff] text-[#0a6fd6]"], grace: ["Grace", "bg-warn-soft text-warn"],
  expired: ["Paused", "bg-black/[.06] text-ink-2"], new: ["No link yet", "bg-black/[.04] text-muted"], suspended: ["Suspended", "bg-danger-soft text-danger"],
};
export function StateBadge({ state, days }: { state: AccessState; days?: number }) {
  const [l, c] = S[state];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${c}`}>{l}{(state === "trial" || state === "pro") && days !== undefined ? ` · ${days}d` : ""}</span>;
}
