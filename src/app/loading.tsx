/**
 * Shown the instant a link is tapped while a server-rendered page (dashboard, admin, sign in…) loads.
 * Next.js prefetches this shell, so taps respond immediately instead of "standing still".
 * Static marketing pages are prefetched whole and never show it.
 */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-[#00c46a]/15">
      <div className="nav-progress h-full w-1/3 rounded-full bg-[#00c46a]" />
    </div>
  );
}
