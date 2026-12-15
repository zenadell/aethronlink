"use client";
import { useEffect, useRef, useState } from "react";

/** True while the element is really on the screen. Moving backgrounds use it to rest when nobody can see them, so phones stay quick. */
export function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => setOn(es[es.length - 1].isIntersecting), { rootMargin: "40px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, on] as const;
}
