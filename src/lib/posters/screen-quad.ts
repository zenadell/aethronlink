/**
 * Screen geometry, done by our code (no AI): where exactly a device's screen glass is in a design,
 * and whether we are sure enough to draw the Knotfy page into it.
 *
 * Why this exists (14 Dec 2026): a language/vision AI is good at saying "there is a phone here" but bad
 * at giving exact corner points. On a tilted phone it returned a thin diagonal strip, our code trusted it
 * and drew a stretched, mirrored Knotfy page across the poster. Rules now:
 *   1. corners are put in order by geometry (never mirrored, never upside down);
 *   2. the shape must look like a real screen (convex, sensible angles and proportions, fills its box);
 *   3. the picture itself must show the screen's edge on all four sides;
 * otherwise the screen is left exactly as designed. A wrong screen is far worse than an unchanged one.
 *
 * Coordinates: points are [x, y] in pixels unless a function says 0..1000.
 */

export type P = [number, number];
export type Quad = [P, P, P, P];
export type Gray = { d: Float32Array; w: number; h: number };

const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const cross = (a: P, b: P) => a[0] * b[1] - a[1] * b[0];
const len = (a: P) => Math.hypot(a[0], a[1]);
const area = (q: P[]) => { let s = 0; for (let i = 0; i < q.length; i++) s += cross(q[i], q[(i + 1) % q.length]); return s / 2; };

/**
 * Puts four corners in the order top-left, top-right, bottom-right, bottom-left of the screen's own
 * picture: clockwise on the image (so the page can never come out mirrored) and with "up" pointing as
 * far up the image as the device allows (so it can never come out upside down). A tall screen (phone)
 * keeps its long side as up/down unless it lies almost flat.
 */
export function orderCorners(pts: P[]): Quad {
  const c: P = [pts.reduce((a, p) => a + p[0], 0) / 4, pts.reduce((a, p) => a + p[1], 0) / 4];
  // Clockwise on screen (y grows downward): sort by angle around the centre.
  const q = [...pts].sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0])) as P[];
  if (area(q) < 0) q.reverse();
  let best: Quad = q as Quad, bestScore = -Infinity;
  for (let r = 0; r < 4; r++) {
    const o = [q[r], q[(r + 1) % 4], q[(r + 2) % 4], q[(r + 3) % 4]] as Quad;
    const top: P = [(o[0][0] + o[1][0]) / 2, (o[0][1] + o[1][1]) / 2], bot: P = [(o[2][0] + o[3][0]) / 2, (o[2][1] + o[3][1]) / 2];
    const up = sub(top, bot), upLen = len(up) || 1;
    const across = (len(sub(o[1], o[0])) + len(sub(o[2], o[3]))) / 2;
    const tall = upLen > across * 1.25, wide = across > upLen * 1.25;
    // How upright this choice is (1 = straight up), plus a preference for keeping a phone tall.
    const upright = -up[1] / upLen;
    const shape = tall ? 0.35 : wide ? 0 : 0.1;
    const s = upright + (upright > Math.cos((70 * Math.PI) / 180) ? shape : 0);
    if (s > bestScore) { bestScore = s; best = o; }
  }
  return best;
}

export type QuadCheck = { ok: true } | { ok: false; reason: string };

/** Does this quad look like a real screen sitting in its box? (Pixel coordinates.) */
export function checkQuad(q: Quad, box: { x0: number; y0: number; x1: number; y1: number }, imgW: number, imgH: number): QuadCheck {
  const a = area(q);
  if (!(a > 0)) return { ok: false, reason: "corners cross or face the wrong way" };
  for (let i = 0; i < 4; i++) {
    const p0 = q[(i + 3) % 4], p1 = q[i], p2 = q[(i + 1) % 4];
    if (cross(sub(p1, p0), sub(p2, p1)) <= 0) return { ok: false, reason: "not a convex shape" };
    const v1 = sub(p0, p1), v2 = sub(p2, p1);
    const ang = (Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (len(v1) * len(v2) || 1)))) * 180) / Math.PI;
    if (ang < 45 || ang > 135) return { ok: false, reason: `a corner angle of ${Math.round(ang)}° is not a screen` };
  }
  const sides = [0, 1, 2, 3].map((i) => len(sub(q[(i + 1) % 4], q[i])));
  if (Math.min(...sides) < Math.min(imgW, imgH) * 0.02) return { ok: false, reason: "too small" };
  // Opposite sides of a flat screen seen in perspective stay within a sensible ratio of each other.
  if (Math.max(sides[0], sides[2]) / Math.min(sides[0], sides[2]) > 1.8 || Math.max(sides[1], sides[3]) / Math.min(sides[1], sides[3]) > 1.8)
    return { ok: false, reason: "opposite sides too different" };
  const across = (sides[0] + sides[2]) / 2, down = (sides[1] + sides[3]) / 2;
  const ratio = Math.max(across, down) / Math.min(across, down);
  if (ratio > 3.2) return { ok: false, reason: `too thin for a screen (${ratio.toFixed(1)} to 1)` };
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  if (bw > 0 && bh > 0) {
    if (a < 0.3 * bw * bh) return { ok: false, reason: "covers too little of the device's box" };
    const m = 0.2 * Math.max(bw, bh);
    if (q.some(([x, y]) => x < box.x0 - m || x > box.x1 + m || y < box.y0 - m || y > box.y1 + m)) return { ok: false, reason: "corners outside the device" };
  }
  return { ok: true };
}

/**
 * How much of each side of the quad lies on a real edge in the picture: the share (0..1) of points along
 * its middle 80% where the picture changes clearly across the side. A real screen's glass/bezel edge runs
 * the whole length of every side; a made-up quad cuts across content, so part of a side finds no edge.
 */
export function edgeSupport(g: Gray, q: Quad): number[] {
  const at = (x: number, y: number) => {
    const xi = Math.max(0, Math.min(g.w - 1, Math.round(x))), yi = Math.max(0, Math.min(g.h - 1, Math.round(y)));
    return g.d[yi * g.w + xi];
  };
  const c: P = [q.reduce((a, p) => a + p[0], 0) / 4, q.reduce((a, p) => a + p[1], 0) / 4];
  const off = Math.max(2, Math.round(Math.min(g.w, g.h) * 0.006));
  return [0, 1, 2, 3].map((i) => {
    const a = q[i], b = q[(i + 1) % 4], L = len(sub(b, a)) || 1;
    let n: P = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (n[0] * (mid[0] - c[0]) + n[1] * (mid[1] - c[1]) < 0) n = [-n[0], -n[1]];
    // Allow the true edge to sit a couple of pixels off our line: take the best of a few offsets.
    // Each point may find the edge a couple of pixels off our line (soft or anti-aliased edges).
    let hit = 0, k = 0;
    for (let t = 0.1; t <= 0.9001; t += 0.8 / 40) {
      let best = 0;
      for (let s = -2; s <= 2; s++) {
        const x = a[0] + (b[0] - a[0]) * t + n[0] * s, y = a[1] + (b[1] - a[1]) * t + n[1] * s;
        best = Math.max(best, Math.abs(at(x + n[0] * off, y + n[1] * off) - at(x - n[0] * off, y - n[1] * off)));
      }
      if (best >= EDGE_STEP) hit++;
      k++;
    }
    return Math.round((hit / k) * 100) / 100;
  });
}

/** A clear edge: the grey level changes by at least this much across it (0-255). */
const EDGE_STEP = 24;
/** Every side must lie on a clear edge for at least this share of its length before we draw. */
export const MIN_EDGE = 0.7;

/**
 * The quad that best fits a mask (1 = screen glass): the four hull points enclosing the largest area.
 * Rounded phone corners are cut slightly; refineQuad then snaps each side to the real edge.
 */
export function quadFromMask(mask: Uint8Array, w: number, h: number): Quad | null {
  const pts: P[] = [];
  for (let y = 0; y < h; y++) {
    let first = -1, last = -1;
    for (let x = 0; x < w; x++) if (mask[y * w + x]) { if (first < 0) first = x; last = x; }
    if (first >= 0) { pts.push([first, y], [last + 1, y]); }
  }
  if (pts.length < 8) return null;
  const hull = convexHull(pts);
  if (hull.length < 4) return null;
  // Keep at most ~48 evenly spaced hull points so the search stays quick.
  const step = Math.max(1, Math.ceil(hull.length / 48));
  const H = hull.filter((_, i) => i % step === 0);
  let best: P[] | null = null, bestA = 0;
  const n = H.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) {
    const a = Math.abs(area([H[i], H[j], H[k], H[l]]));
    if (a > bestA) { bestA = a; best = [H[i], H[j], H[k], H[l]]; }
  }
  return best ? orderCorners(best) : null;
}

function convexHull(points: P[]): P[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const c = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: P[] = [], up: P[] = [];
  for (const q of p) { while (lo.length >= 2 && c(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && c(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
