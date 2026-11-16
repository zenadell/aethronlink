import { aiOn } from "@/lib/ai";
import { Assistant } from "@/components/admin/assistant";

export default function AiPage() {
  return (
    <div className="space-y-5">
      <div><h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em]">AI assistant</h1><p className="mt-2 text-[14px] text-muted">Plain-English questions about users, money, growth and Boosts.</p></div>
      <Assistant aiOn={aiOn()} />
    </div>
  );
}
