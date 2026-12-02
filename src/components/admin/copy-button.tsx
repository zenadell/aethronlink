"use client";
import { useState } from "react";

/** Copies text and says so. */
export function CopyButton({ text, label = "Copy link", className = "" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); }
    catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
    setDone(true); setTimeout(() => setDone(false), 1800);
  };
  return <button type="button" onClick={copy} className={className}>{done ? "Copied ✓" : label}</button>;
}
