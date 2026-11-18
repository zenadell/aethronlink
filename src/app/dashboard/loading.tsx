/** Shown the instant a dashboard tab is tapped, while the page loads. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-5">
      <div className="space-y-2.5"><div className="skel h-3.5 w-28" /><div className="skel h-8 w-56" /></div>
      <div className="rounded-[20px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="space-y-2"><div className="skel h-3 w-16" /><div className="skel h-7 w-24" /></div>)}
        </div>
        <div className="skel mt-6 h-40 w-full" />
      </div>
      <div className="rounded-[20px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.07)]">
        {[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-3 py-3"><div className="skel h-9 w-9 rounded-full" /><div className="flex-1 space-y-2"><div className="skel h-3 w-1/2" /><div className="skel h-3 w-1/3" /></div></div>)}
      </div>
    </div>
  );
}
