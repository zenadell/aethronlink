import { requireAdmin } from "@/lib/admin/guard";
import { FEATURES, featureStates, type Feature } from "@/lib/features";
import { toggleFeature } from "./actions";

export const dynamic = "force-dynamic";

/** One switch per feature: launch things gradually, or pause one. Admins always keep access, to test. */
export default async function AdminFeatures() {
  await requireAdmin();
  const on = await featureStates();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Features</h1>
        <p className="text-[13.5px] text-muted">Switch any feature on or off for sellers and visitors. While a feature is off, its menu item and page disappear for sellers; you, as admin, can still use it to test. Nothing is deleted. When you switch one on, sellers see a green &ldquo;New&rdquo; badge on it for 14 days (until they open it); tick &ldquo;Tell sellers&rdquo; to also show them a one-time notice.</p>
      </div>
      <section className="divide-y divide-black/[.05] rounded-[24px] bg-white px-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)] sm:px-6">
        {(Object.keys(FEATURES) as Feature[]).map((f) => (
          <form key={f} action={toggleFeature} className="flex items-center justify-between gap-4 py-4">
            <input type="hidden" name="feature" value={f} /><input type="hidden" name="on" value={on[f] ? "0" : "1"} />
            <div className="min-w-0">
              <p className="text-[14.5px] font-medium">{FEATURES[f].name} <span className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${on[f] ? "bg-brand-soft text-brand" : "bg-black/[.06] text-muted"}`}>{on[f] ? "On" : "Off"}</span></p>
              <p className="mt-0.5 text-[13px] text-muted">{FEATURES[f].desc}</p>
            </div>
            {!on[f] && <label className="flex shrink-0 items-center gap-1.5 text-[12px] text-muted"><input type="checkbox" name="tell" value="1" className="accent-[var(--brand)]" />Tell sellers</label>}
            <button aria-label={`${on[f] ? "Switch off" : "Switch on"} ${FEATURES[f].name}`} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on[f] ? "bg-brand" : "bg-black/15"}`}>
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on[f] ? "left-[22px]" : "left-0.5"}`} />
            </button>
          </form>
        ))}
      </section>
    </div>
  );
}
