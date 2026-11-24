import { db } from "@/lib/db";
import { KeysPanel, PlannerSwitch } from "@/components/admin/ai-keys";
import { plannerProvider } from "@/lib/ai-keys";

export const dynamic = "force-dynamic";
export const metadata = { title: "AI keys · Admin" };

export default async function AiKeysPage() {
  const rows = await db.aiKey.findMany({ where: { provider: "gemini" }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true, label: true, last4: true, active: true, restUntil: true, lastError: true, lastOkAt: true, uses: true } });
  const env = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || "";
  const now = Date.now();
  const planner = await plannerProvider();
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Models and keys</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">AI keys</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Which AI runs the poster engine, and your Gemini keys. Keys are used top to bottom. When Google says a key is out of credit, it rests for an hour and the next one takes over; when Google is just busy, Knotfy waits and tries again. Keys are stored encrypted and only the last 4 characters are shown.</p>
      </div>
      <PlannerSwitch planner={planner} openai={!!process.env.OPENAI_API_KEY} />
      <KeysPanel
        keys={rows.map((r) => ({ id: r.id, label: r.label, last4: r.last4, active: r.active, resting: !!r.restUntil && r.restUntil.getTime() > now, restMins: r.restUntil ? Math.max(0, Math.ceil((r.restUntil.getTime() - now) / 60000)) : 0, lastError: r.lastError, lastOk: r.lastOkAt?.toISOString() ?? null, uses: r.uses }))}
        envLast4={env ? env.slice(-4) : null}
      />
      <section className="glass-card rounded-[26px] p-5 text-[13.5px] leading-relaxed text-ink-2 sm:p-6">
        <p className="font-semibold text-ink">Which models use which key</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><b className="font-medium text-ink">Reading the design, planning and the quality check</b>: {planner === "gpt" ? "GPT (the OpenAI key in Vercel)" : "Gemini 3.8 Flash (the keys on this page)"}. Change it with the switch above.</li>
          <li><b className="font-medium text-ink">Painting</b>: GPT Image 2.6 Flare for Pro, GPT Image 2.6 Sunburst for Business (OpenAI key).</li>
          <li><b className="font-medium text-ink">Gemini keys here</b> are used when Gemini is chosen above, and for labelling the poster library then.</li>
        </ul>
      </section>
    </div>
  );
}
