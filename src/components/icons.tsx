const P = (d: string) => function I({ className = "" }: { className?: string }) {
  return <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
};
export const IconHome = P("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z");
export const IconLink = P("M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1");
export const IconCoins = P("M9 7c0 1.66 2.69 3 6 3s6-1.34 6-3-2.69-3-6-3-6 1.34-6 3zM9 7v4c0 1.66 2.69 3 6 3s6-1.34 6-3V7M3 13c0 1.66 2.69 3 6 3M3 13v4c0 1.66 2.69 3 6 3s6-1.34 6-3M3 13c0-1.3 1.6-2.4 3.9-2.8");
export const IconPlus = P("M12 5v14M5 12h14");
export const IconShield = P("M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z");
export const IconArrow = P("M5 12h14M13 6l6 6-6 6");
export const IconQr = P("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2");
export const IconLogout = P("M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3");
export const IconChart = P("M4 20V10M10 20V4M16 20v-7M22 20H2");
