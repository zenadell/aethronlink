"use client";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Pop-ups take turns: only one is ever on screen. When one closes, the next waits 2 seconds, so they
 * never stack or feel like a glitch. If several want to open at once, the most important goes first
 * (lower number = higher priority). The line survives page changes inside the app.
 */
export const POPUP = { welcome: 0, notice: 1, google: 2, progress: 3, community: 4, install: 4.5, upgrade: 5, promo: 6 } as const;
const GAP_MS = 2000;
const GATHER_MS = 450; // let everything that loads together line up before choosing

type Req = { key: string; pri: number; at: number };
let holder: string | null = null;
let waiting: Req[] = [];
let calmUntil = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function pump() {
  if (holder || !waiting.length) return;
  const wait = calmUntil - Date.now();
  if (wait > 0) { clearTimeout(timer); timer = setTimeout(pump, wait); return; }
  waiting.sort((a, b) => a.pri - b.pri || a.at - b.at);
  holder = waiting.shift()!.key;
  emit();
}

function ask(key: string, pri: number) {
  if (holder === key || waiting.some((w) => w.key === key)) return;
  waiting.push({ key, pri, at: Date.now() });
  clearTimeout(timer);
  timer = setTimeout(pump, GATHER_MS);
}

function done(key: string) {
  waiting = waiting.filter((w) => w.key !== key);
  if (holder !== key) return;
  holder = null;
  calmUntil = Date.now() + GAP_MS;
  emit();
  clearTimeout(timer);
  timer = setTimeout(pump, GAP_MS);
}

/** True while this pop-up has the screen. `want` = it would like to show now. */
export function usePopupTurn(key: string, want: boolean, pri: number) {
  const h = useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => holder, () => null);
  useEffect(() => { if (want) ask(key, pri); else done(key); }, [want, key, pri]);
  useEffect(() => () => done(key), [key]);
  return want && h === key;
}
