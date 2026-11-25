"use client";
import { useSyncExternalStore } from "react";

/**
 * Unsaved profile edits, shared between the editors and the phone preview so the preview
 * changes while the seller types, before they publish. Only the owner's own browser sees a draft.
 */
export type ProfileDraft = { design?: unknown; fields?: Record<string, string>; as?: "pro" | "business" };

let draft: ProfileDraft = {};
const subs = new Set<() => void>();

export function setDraft<K extends keyof ProfileDraft>(k: K, v: ProfileDraft[K] | null) {
  const next = { ...draft };
  if (v == null) delete next[k]; else next[k] = v;
  draft = next;
  subs.forEach((f) => f());
}

export function useDraft() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => draft, () => draft);
}

/** The public page URL with the draft attached (empty draft = the published page). */
export function draftUrl(base: string, d: ProfileDraft) {
  if (!d.design && !d.fields) return base;
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${base}${base.includes("?") ? "&" : "?"}draft=${b64}`;
}
