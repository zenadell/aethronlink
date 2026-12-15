"use client";
import { useEffect, useRef, useState } from "react";
import type { PageDesign } from "@/lib/page-design";

/**
 * Colour sets for the liquid light. Each set is three neighbouring shades of one family, so the colours
 * melt into each other as one liquid instead of looking like separate spots.
 */
export const LIQUID_COLORS = {
  emerald: { name: "Emerald", c: ["#0fd47e", "#7cf0b4", "#0a8f6a"] },
  aurora: { name: "Aurora", c: ["#19d3c5", "#4f8dff", "#8ff0c8"] },
  violet: { name: "Violet", c: ["#8a5cff", "#e07cff", "#4b36c9"] },
  sunset: { name: "Sunset", c: ["#ff8a4c", "#ff5f8f", "#ffc65c"] },
  ocean: { name: "Ocean", c: ["#2f7bff", "#38d6ff", "#1b3fb8"] },
  gold: { name: "Gold", c: ["#ffcf5c", "#f39a2e", "#fff0bf"] },
  rose: { name: "Rose", c: ["#ff6f91", "#ffb0c5", "#c9365e"] },
} as const;
export type LiquidColor = keyof typeof LIQUID_COLORS;

export type LiquidSettings = { color: string; speed: number; strength: number; soft: number; flow: "drift" | "rise" | "swirl"; dark: boolean };

export const liquidFrom = (d: PageDesign): LiquidSettings => ({ color: d.liquidColor, speed: d.liquidSpeed, strength: d.liquidStrength, soft: d.liquidSoft, flow: d.liquidFlow, dark: d.mode === "dark" });

/** The seller's liquid light behind their whole page. */
export function PageLiquid({ d }: { d: PageDesign }) {
  // An aura, not wallpaper: the light glows at the top behind the cover and melts into the page as you go
  // down, with a fine grain over it (what makes gradients look soft and expensive instead of plastic).
  const fade = "linear-gradient(180deg, #000 0%, #000 28%, rgba(0,0,0,.55) 52%, transparent 78%)";
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10" style={{ maskImage: fade, WebkitMaskImage: fade }}>
      <LiquidCanvas s={liquidFrom(d)} className="absolute inset-0" />
      <div className="absolute inset-0 opacity-[.07] mix-blend-overlay" style={{ backgroundImage: GRAIN, backgroundSize: "160px 160px" }} />
    </div>
  );
}
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

// One continuous colour field, warped by layered noise (the way Stripe-style mesh gradients flow), so the
// colours fold into each other like liquid. Drawn small and stretched: it's soft by nature, and cheap on phones.
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform float uT, uWarp, uStr, uDark; uniform int uFlow;
uniform vec3 uC1, uC2, uC3;
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(dot(h2(i), f), dot(h2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(h2(i + vec2(0, 1)), f - vec2(0, 1)), dot(h2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p){ float v = 0.0, a = 0.6; mat2 r = mat2(0.8, 0.6, -0.6, 0.8); for (int i = 0; i < 3; i++) { v += a * noise(p); p = r * p * 1.9; a *= 0.42; } return v; }
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y) * 0.85;
  float t = uT;
  if (uFlow == 1) { p.y -= t * 0.55; p.x += sin(p.y * 0.8 + t * 0.3) * 0.15; }
  else if (uFlow == 2) { float r = length(p); float a = t * 0.35 + 1.1 / (r + 0.55); p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p; }
  else { p.x += t * 0.22; }
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.18)), fbm(p + vec2(5.2, 1.3) - t * 0.15));
  vec2 r = vec2(fbm(p + uWarp * q + vec2(1.7, 9.2) + t * 0.12), fbm(p + uWarp * q + vec2(8.3, 2.8) - t * 0.1));
  float f = clamp(fbm(p + uWarp * r) * 1.9 + 0.5, 0.0, 1.0);
  vec3 col = mix(uC1, uC2, smoothstep(0.15, 0.85, f));
  col = mix(col, uC3, smoothstep(0.2, 0.75, length(r) * 1.8));
  // A soft glossy crest where the liquid folds: what makes it read as liquid rather than a gradient.
  float crest = smoothstep(0.62, 0.95, f) * (0.18 + 0.22 * uDark);
  col = mix(col, vec3(1.0), crest);
  float a = uStr * mix(0.35, 1.0, smoothstep(0.1, 0.8, f + 0.35 * length(q)));
  gl_FragColor = vec4(col * a, a);
}`;
const VERT = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** The liquid itself, in any box. Rests (one still frame) for people who ask their phone to reduce motion. */
export function LiquidCanvas({ s, className = "" }: { s: LiquidSettings; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef(s);
  live.current = s;
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const cv = ref.current;
    const gl = cv?.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true, powerPreference: "low-power" });
    if (!cv || !gl) { setFallback(true); return; }
    const sh = (type: number, src: string) => { const x = gl.createShader(type)!; gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setFallback(true); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const U = { res: u("uRes"), t: u("uT"), warp: u("uWarp"), str: u("uStr"), dark: u("uDark"), flow: u("uFlow"), c1: u("uC1"), c2: u("uC2"), c3: u("uC3") };

    // Draw at about half the screen's size and let the browser stretch it: smooth, and light on phones.
    const size = () => {
      const w = Math.max(64, Math.round(cv.clientWidth * 0.5)), h = Math.max(64, Math.round(cv.clientHeight * 0.5));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    };
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = 0, clock = 0, prev = performance.now();
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 33) return; // about 30 frames a second is plenty for something this slow
      last = now;
      const st = live.current;
      clock += ((now - prev) / 1000) * 0.3 * st.speed; // speed changes take effect smoothly, without jumps
      prev = now;
      size();
      const set = LIQUID_COLORS[st.color as LiquidColor] ?? LIQUID_COLORS.emerald;
      gl.uniform2f(U.res, cv.width, cv.height);
      gl.uniform1f(U.t, clock + 3);
      gl.uniform1f(U.warp, 0.5 + ((Math.min(120, Math.max(20, st.soft)) - 20) / 100) * 3.0); // How liquid: calm waves → marbled swirls
      gl.uniform1f(U.str, (st.dark ? 0.2 : 0.12) + st.strength * (st.dark ? 0.75 : 0.5)); // How noticeable
      gl.uniform1f(U.dark, st.dark ? 1 : 0);
      gl.uniform1i(U.flow, st.flow === "rise" ? 1 : st.flow === "swirl" ? 2 : 0);
      gl.uniform3f(U.c1, ...rgb(set.c[0])); gl.uniform3f(U.c2, ...rgb(set.c[1])); gl.uniform3f(U.c3, ...rgb(set.c[2]));
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (still) cancelAnimationFrame(raf);
    };
    // Draws only while it is on the screen: scrolled away or in a background tab, it rests.
    let shown = true;
    const vis = () => { cancelAnimationFrame(raf); if (shown && document.visibilityState === "visible") { prev = performance.now(); raf = requestAnimationFrame(draw); } };
    document.addEventListener("visibilitychange", vis);
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => { const now = es[es.length - 1].isIntersecting; if (now !== shown) { shown = now; vis(); } });
    io?.observe(cv);
    draw(performance.now() + 40); // paint the first frame straight away, then keep flowing
    return () => { cancelAnimationFrame(raf); io?.disconnect(); document.removeEventListener("visibilitychange", vis); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  }, []);

  if (fallback) return <CssLiquid s={s} className={className} />;
  return <canvas ref={ref} aria-hidden className={`${className} h-full w-full`} />;
}

/** For the rare phone without WebGL: the older soft drifting light. */
function CssLiquid({ s, className }: { s: LiquidSettings; className: string }) {
  const c = LIQUID_COLORS[s.color as LiquidColor] ?? LIQUID_COLORS.emerald;
  return (
    <div aria-hidden className={`${className} overflow-hidden`}
      style={{ ["--pl-1" as string]: c.c[0], ["--pl-2" as string]: c.c[1], ["--pl-3" as string]: c.c[2], ["--pl-speed" as string]: String(s.speed), ["--pl-blur" as string]: `${s.soft}px`, ["--pl-o" as string]: String(Math.min(1, 0.2 + s.strength)) }}>
      <div className={`absolute inset-0 ${s.flow === "swirl" ? "kn-pl-swirl" : ""} ${s.flow === "rise" ? "kn-pl-rise" : ""}`}>
        <span className="kn-pl kn-pl-a" /><span className="kn-pl kn-pl-b" /><span className="kn-pl kn-pl-c" />
      </div>
    </div>
  );
}
