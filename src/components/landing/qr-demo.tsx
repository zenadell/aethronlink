import QRCode from "qrcode";
import { BRAND_HOST } from "@/lib/brand";

/** A real, scannable QR (server-rendered) with a scanning beam. */
export async function QrDemo() {
  const svg = await QRCode.toString(`https://${BRAND_HOST}/amakabags/qr`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#060908ff", light: "#ffffff00" } });
  return (
    <div className="relative grid aspect-square w-[132px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-3 shadow-[0_0_0_1px_rgba(0,0,0,.06),0_12px_30px_-12px_rgba(0,0,0,.2)]">
      <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="absolute inset-x-0 top-[35%] h-10 bg-gradient-to-b from-transparent via-brand/45 to-transparent" style={{ animation: "float 2.4s ease-in-out infinite" }} />
    </div>
  );
}
