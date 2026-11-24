import { logTokenInfo } from "@/lib/log-access";
import { LogsViewer } from "@/components/admin/logs-viewer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Logs · Admin" };

export default async function LogsPage() {
  const link = await logTokenInfo();
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-muted">Under the hood</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[40px]">Logs</h1>
        <p className="mt-3 max-w-2xl text-[14px] text-ink-2">Everything Knotfy&apos;s AI does, step by step: reading the design, planning, painting, the quality check, which model and key it used (last 4 characters only), how long each step took, and the exact error when something fails. Server crashes and error pages appear here too, with the code the error page shows. Lines are kept for 14 days.</p>
      </div>
      <LogsViewer linkExp={link?.exp ?? null} />
    </div>
  );
}
