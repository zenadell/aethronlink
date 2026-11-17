import { ChannelIcon, channelColor } from "../channel-icon";
import { Mark } from "../ui";
import { BRAND_HOST } from "@/lib/brand";

const CH = [["ig", "Instagram bio", 670, 192, 14], ["status", "WhatsApp Status", 427, 125, 21], ["page", "Trust page", 422, 69, 26], ["qr", "Flyer / QR code", 390, 32, 41], ["tt", "TikTok", 79, 283, 2]] as const;
const PTS = [22, 30, 26, 41, 35, 52, 44, 58, 49, 63, 57, 71, 62, 79, 70, 84, 76, 92];

/** A faithful, static miniature of the real dashboard (light), used on the landing page. */
export function DashPreview() {
  const w = 600, h = 170;
  const p = PTS.map((v, i) => [(i / (PTS.length - 1)) * w, h - (v / 100) * (h - 14)]);
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2; d += ` C${mx},${p[i][1]} ${mx},${p[i + 1][1]} ${p[i + 1][0]},${p[i + 1][1]}`; }
  return (
    <div className="overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.06),0_60px_120px_-40px_rgba(0,0,0,.35)]">
      <div className="flex items-center gap-2 border-b border-black/[.06] bg-[#fbfbfd] px-4 py-3">
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} className="h-3 w-3 rounded-full" style={{ background: c }} />)}
        <span className="mx-auto rounded-md bg-black/[.04] px-16 py-1 text-[11.5px] text-muted">{BRAND_HOST}/dashboard</span>
      </div>
      <div className="grid grid-cols-[180px_1fr] bg-[#f5f5f7] max-md:grid-cols-1">
        <aside className="hidden flex-col gap-1 border-r border-black/[.05] bg-white/70 p-4 md:flex">
          <div className="mb-4 flex items-center gap-2"><Mark size={22} /><span className="text-[13px] font-semibold">Knotfy</span></div>
          {["Overview", "Links", "Report", "Sales"].map((x, i) => <span key={x} className={`rounded-lg px-2.5 py-1.5 text-[12.5px] ${i === 0 ? "bg-black/[.05] font-medium text-ink" : "text-muted"}`}>{x}</span>)}
          <div className="mt-auto rounded-xl bg-brand-soft p-2.5 text-[11.5px] font-medium text-brand-ink">Ban shield on</div>
        </aside>
        <div className="space-y-3 p-4 sm:p-5">
          <p className="text-[12px] text-muted">Good morning, Amaka</p>
          <p className="-mt-1 text-[22px] font-semibold tracking-[-0.03em]">Here&apos;s your money.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_200px]">
            <div className="rounded-2xl bg-white p-4 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
              <p className="text-[11.5px] text-muted">Revenue logged · 30 days</p>
              <p className="text-[30px] font-semibold tracking-[-0.035em] tabular">₦2,474,000</p>
              <p className="text-[11.5px] font-medium text-brand">▲ 61% vs previous 30 days</p>
              <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-[120px] w-full" preserveAspectRatio="none">
                <defs><linearGradient id="dp-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a9f5c" stopOpacity=".22" /><stop offset="1" stopColor="#0a9f5c" stopOpacity="0" /></linearGradient></defs>
                <path d={`${d} L${w},${h} L0,${h} Z`} fill="url(#dp-f)" />
                <path d={d} fill="none" stroke="#0a9f5c" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <div className="grid gap-3">
              <div className="rounded-2xl bg-white p-4 shadow-[0_0_0_1px_rgba(0,0,0,.04)]"><p className="text-[11.5px] text-muted">Chat → sale</p><p className="text-[26px] font-semibold tracking-[-0.03em]">15%</p></div>
              <div className="rounded-2xl bg-white p-4 shadow-[0_0_0_1px_rgba(0,0,0,.04)]"><p className="text-[11.5px] text-muted">Each chat is worth</p><p className="text-[26px] font-semibold tracking-[-0.03em] text-brand">₦3,172</p></div>
            </div>
          </div>
          <div className="rounded-2xl bg-white p-2 shadow-[0_0_0_1px_rgba(0,0,0,.04)]">
            {CH.map(([k, n, v, c, cv]) => (
              <div key={k} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl px-2.5 py-2 sm:grid-cols-[auto_1fr_60px_50px_120px]">
                <ChannelIcon k={k} size={28} />
                <span className="text-[13px] font-medium">{n}</span>
                <span className="hidden text-right text-[12px] text-muted sm:block">{c} chats</span>
                <span className="hidden text-right text-[12px] text-muted sm:block">{cv}%</span>
                <div className="text-right">
                  <p className="text-[13px] font-semibold tabular">₦{v}K</p>
                  <div className="ml-auto mt-1 h-1.5 w-full max-w-[110px] rounded-full bg-black/[.05]"><div className="h-full rounded-full" style={{ width: `${(v / 670) * 100}%`, background: channelColor(k) }} /></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
