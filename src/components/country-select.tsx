"use client";
import { getCountries, getCountryCallingCode } from "libphonenumber-js";
import { useMemo } from "react";
import { inputCls } from "./ui";

const TOP = ["NG", "GH", "KE", "ZA", "US", "GB", "IN", "BR", "ID"];

export function CountrySelect({ value, onChange, name = "country" }: { value: string; onChange?: (v: string) => void; name?: string }) {
  const opts = useMemo(() => {
    const dn = new Intl.DisplayNames(["en"], { type: "region" });
    const all = getCountries().map((c) => ({ c, label: `${dn.of(c) ?? c} (+${getCountryCallingCode(c)})` }));
    const top = TOP.map((c) => all.find((a) => a.c === c)!).filter(Boolean);
    const rest = all.filter((a) => !TOP.includes(a.c)).sort((a, b) => a.label.localeCompare(b.label));
    return { top, rest };
  }, []);
  return (
    <select name={name} value={value} onChange={(e) => onChange?.(e.target.value)} className={inputCls} aria-label="Country">
      <optgroup label="Popular">{opts.top.map((o) => <option key={o.c} value={o.c} suppressHydrationWarning>{o.label}</option>)}</optgroup>
      <optgroup label="All countries">{opts.rest.map((o) => <option key={o.c} value={o.c} suppressHydrationWarning>{o.label}</option>)}</optgroup>
    </select>
  );
}
