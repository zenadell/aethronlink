"use client";
import { useEffect, useState, useTransition } from "react";
import { aiJobStatus, aiPosterLeftovers, aiPosterRemoveLeftoverStart } from "@/app/dashboard/ai-actions";
import type { Spot } from "./spot-marker";

/**
 * The old design's logo still showing on an AI poster: found with a free check each time the
 * image changes, removed for free on request (it was the AI's miss, not the seller's change).
 */
export function useLeftovers(id: string | null, image: string | null, onImage: (image: string) => void) {
  const [items, setItems] = useState<{ label: string; box: Spot }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [removing, start] = useTransition();
  useEffect(() => {
    setItems([]);
    if (!id || !image) return;
    let live = true;
    aiPosterLeftovers({ id }).then((l) => { if (live) setItems(l as { label: string; box: Spot }[]); }).catch(() => null);
    return () => { live = false; };
  }, [id, image]);
  const remove = () => { if (!id) return; setError(null); start(async () => {
    const s = await aiPosterRemoveLeftoverStart({ id, index: 0 });
    if (!s.ok) { setError(s.error); return; }
    for (let i = 0; i < 90; i++) {
      await new Promise((ok) => setTimeout(ok, 4000));
      const st = await aiJobStatus(s.jobId).catch(() => null);
      if (st?.status === "done") { if (!st.ok) setError(st.error); else onImage(st.image); return; }
    }
    setError("This is taking unusually long. Check back in a minute.");
  }); };
  return { items, boxes: items.map((i) => i.box), removing, remove, error };
}
