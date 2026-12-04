"""Knotfy poster tools: deterministic ingest for licensed overlay templates.

1. OCR (RapidOCR, PaddleOCR models) finds every text line, with its angle.
2. LaMa (ONNX) erases those lines and the logo marks, region by region, so only text pixels change.
3. Font matching: a Google Fonts classifier (storia/font-classify, EfficientNet-B3) proposes families,
   then each candidate is rendered with the original words and compared to the real letter pixels to
   fix the exact family, weight, size and letter-spacing.

The AI never draws: it only picks words later. Everything here is measured from the pixels.
"""
from __future__ import annotations

import math
import os
import re
import time
import urllib.request

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageDraw, ImageFont

MODELS = os.environ.get("POSTER_MODELS", os.path.join(os.path.dirname(__file__), "models"))
FONT_CACHE = os.path.join(MODELS, "gfonts")
os.makedirs(FONT_CACHE, exist_ok=True)


def _download(url: str, path: str):
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        urllib.request.urlretrieve(url, path)
    return path


HF = "https://huggingface.co"
LAMA = _download(f"{HF}/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx", os.path.join(MODELS, "lama_fp32.onnx"))
FC_MODEL = _download(f"{HF}/storia/font-classify-onnx/resolve/main/model.onnx", os.path.join(MODELS, "fontclassify", "model.onnx"))
FC_CFG = _download(f"{HF}/storia/font-classify-onnx/resolve/main/model_config.yaml", os.path.join(MODELS, "fontclassify", "model_config.yaml"))

_lama = ort.InferenceSession(LAMA, providers=["CPUExecutionProvider"])
_lama_in = [i.name for i in _lama.get_inputs()]
_fc = ort.InferenceSession(FC_MODEL, providers=["CPUExecutionProvider"])
_classes = [l[2:].strip() for l in open(FC_CFG).read().splitlines() if l.startswith("- ")]
_ocr = None


def ocr_engine():
    global _ocr
    if _ocr is None:
        from rapidocr import RapidOCR
        _ocr = RapidOCR()
    return _ocr


# ── 1. OCR ──
def find_lines(bgr: np.ndarray) -> list[dict]:
    res = ocr_engine()(bgr)
    out = []
    for quad, txt, sc in zip(res.boxes if res.boxes is not None else [], res.txts or [], res.scores or []):
        # Latin posters: a "word" with no Latin letters or digits is a logo mark or icon OCR misread.
        if sc >= 0.5 and txt.strip() and re.search(r"[A-Za-z0-9₦$€£%]", txt):
            out.append({"quad": np.array(quad, np.float32).tolist(), "text": txt, "score": float(sc)})
    return out


# ── 2. LaMa erase ──
def _lama_patch(crop_bgr, crop_mask):
    h, w = crop_mask.shape
    im = cv2.resize(cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB), (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    mk = (cv2.resize(crop_mask, (512, 512), interpolation=cv2.INTER_NEAREST) > 127).astype(np.float32)
    out = _lama.run(None, {_lama_in[0]: im.transpose(2, 0, 1)[None], _lama_in[1]: mk[None, None]})[0][0].transpose(1, 2, 0)
    if out.max() <= 1.5:
        out = out * 255.0
    out = np.clip(out, 0, 255).astype(np.uint8)
    return cv2.cvtColor(cv2.resize(out, (w, h), interpolation=cv2.INTER_CUBIC), cv2.COLOR_RGB2BGR)


def _smooth_fill(img, comp, ring):
    """Flat colour or gradient around the hole: fill with the fitted surface plus matching grain.
    Pixel-exact on plain and gradient backgrounds, where LaMa can leave faint smudges. None if the ring isn't smooth."""
    ys, xs = np.nonzero(ring)
    if len(xs) < 40:
        return None
    # Thin vertical strokes crossing the ring (frame lines; redrawn later by _continue_strokes) don't count:
    # a pixel unlike its neighbours 4px left and right, while those two agree.
    Y = img.astype(np.float32) @ np.array([0.114, 0.587, 0.299], np.float32)
    xl, xr = np.clip(xs - 4, 0, img.shape[1] - 1), np.clip(xs + 4, 0, img.shape[1] - 1)
    thin = (np.abs(Y[ys, xs] - (Y[ys, xl] + Y[ys, xr]) / 2) > 12) & (np.abs(Y[ys, xl] - Y[ys, xr]) < 10)
    if thin.any() and thin.mean() < 0.2:
        ys, xs = ys[~thin], xs[~thin]
    sc = float(max(img.shape[:2]))
    A = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], axis=1)
    X = A(xs / sc, ys / sc)
    vals = img[ys, xs].astype(np.float64)
    coef, *_ = np.linalg.lstsq(X, vals, rcond=None)
    rms = np.sqrt(((X @ coef - vals) ** 2).mean(axis=0))
    if rms.max() > 3.2:
        return None
    hy, hx = np.nonzero(comp)
    # Grain = the ring's fine detail only (not the surface's misfit): pixel minus its 1px-blurred self.
    fine = (img.astype(np.float32) - cv2.GaussianBlur(img, (0, 0), 1.0).astype(np.float32))[ys, xs].mean(axis=1)
    grain = 1.4826 * float(np.median(np.abs(fine - np.median(fine)))) * 1.6
    fill = A(hx / sc, hy / sc) @ coef
    inter, ok = _edge_interp(comp, ys, xs, vals, hy, hx)
    fill[ok] = inter[ok]
    fill += np.random.default_rng(7).normal(0, 1, (len(hx), 1)) * min(grain, float(rms.mean()))
    return hy, hx, np.clip(fill, 0, 255).astype(np.uint8)


def _edge_interp(comp, ys, xs, vals, hy, hx):
    """The hole filled by straight interpolation between the edge pixels on either side (down each column
    and along each row, weighted to the short way across). On a smooth background this meets the
    surroundings exactly, where a fitted surface can bulge a level or two across a long text line."""
    h, w = comp.shape
    R = np.full((h, w, 3), np.nan, np.float32)
    R[ys, xs] = vals
    def edge(vals):  # mean of the valid edge pixels next to a run end
        v = vals[~np.isnan(vals[:, 0])]
        return v.mean(axis=0) if len(v) else None
    acc = np.zeros((h, w, 3), np.float32)
    wsum = np.zeros((h, w), np.float32)
    for axis in (0, 1):
        M = comp if axis == 0 else comp.T
        RR = R if axis == 0 else R.transpose(1, 0, 2)
        A = acc if axis == 0 else acc.transpose(1, 0, 2)
        Wt = wsum if axis == 0 else wsum.T
        for x in np.nonzero(M.any(axis=0))[0]:
            col = np.nonzero(M[:, x])[0]
            starts = col[np.r_[True, np.diff(col) > 1]]
            ends = col[np.r_[np.diff(col) > 1, True]]
            for a, b in zip(starts, ends):
                lo, hi = max(0, a - 3), min(M.shape[0], b + 4)
                xa, xb = max(0, x - 4), min(M.shape[1], x + 5)  # a few columns wide: edge noise isn't streaked down
                top = edge(RR[lo:a, xa:xb].reshape(-1, 3))
                bot = edge(RR[b + 1:hi, xa:xb].reshape(-1, 3))
                if top is None or bot is None:
                    continue
                t = np.linspace(0, 1, b - a + 3, dtype=np.float32)[1:-1, None]
                wgt = 1.0 / (b - a + 2)
                A[a:b + 1, x] += (top * (1 - t) + bot * t) * wgt
                Wt[a:b + 1, x] += wgt
    out = np.zeros((len(hy), 3), np.float32)
    ok = wsum[hy, hx] > 0
    out[ok] = acc[hy[ok], hx[ok]] / wsum[hy[ok], hx[ok]][:, None]
    return out, ok


def _circle3(p):
    (x1, y1), (x2, y2), (x3, y3) = p
    a = np.array([[x2 - x1, y2 - y1], [x3 - x1, y3 - y1]], np.float64)
    if abs(np.linalg.det(a)) < 1e-6:
        return None
    b = 0.5 * np.array([x2 ** 2 - x1 ** 2 + y2 ** 2 - y1 ** 2, x3 ** 2 - x1 ** 2 + y3 ** 2 - y1 ** 2])
    cx, cy = np.linalg.solve(a, b)
    return cx, cy, float(np.hypot(x1 - cx, y1 - cy))


def _shapes(pts, tol=1.2):
    """Circles and straight lines that explain a set of edge pixels (RANSAC; up to six shapes).
    A model is ("c", cx, cy, r) or ("l", nx, ny, d)."""
    out, rng = [], np.random.default_rng(3)
    pts = pts.copy()
    while len(pts) >= 20 and len(out) < 6:
        best, best_in = None, None
        for _ in range(250):
            s = pts[rng.choice(len(pts), 3, replace=False)]
            cands = []
            c = _circle3(s)
            if c and c[2] < 20000:
                cands.append(("c",) + c)
            dx, dy = s[1] - s[0]
            n = np.hypot(dx, dy)
            if n > 0:
                nx, ny = -dy / n, dx / n
                cands.append(("l", nx, ny, nx * s[0][0] + ny * s[0][1]))
            for m in cands:
                inl = np.abs(_side(m, pts[:, 0], pts[:, 1])) < tol
                # A line wins ties: simpler.
                if best_in is None or inl.sum() > best_in.sum() + (2 if m[0] == "c" else 0):
                    best, best_in = m, inl
        if best is None or best_in.sum() < max(20, 0.12 * len(pts)):
            break
        out.append(best)
        pts = pts[~best_in]
    return out


def _side(m, x, y):
    """Signed distance to a shape: positive inside a circle / on the normal's side of a line."""
    x = np.asarray(x, np.float64); y = np.asarray(y, np.float64)
    if m[0] == "c":
        return m[3] - np.hypot(x - m[1], y - m[2])
    return m[1] * x + m[2] * y - m[3]


def _flat_fill(img, comp, ring, unknown):
    """Graphic backgrounds made of a few flat colours (a panel, circles, stripes): find those colours on the
    ring, carry their edges through the hole (OpenCV inpainting), snap every pixel to its colour and add
    the ring's grain. Crisp where LaMa would blur or tint a large hole. None if the ring isn't a few flat inks.
    unknown = every pixel of this crop that isn't real background yet (all pending holes)."""
    ys, xs = np.nonzero(ring)
    if len(xs) < 60:
        return None
    # Flatness is judged on a lightly blurred copy: JPEG ringing (fine, high-frequency) averages out there,
    # a soft glow or gradient (broad) doesn't.
    raw_vals = img[ys, xs].astype(np.float32)
    vals = cv2.GaussianBlur(img, (0, 0), 1.2)[ys, xs].astype(np.float32)
    best = None
    for k in (1, 2, 3, 4):
        if k == 1:
            centres = np.median(vals, axis=0)[None]
            lab = np.zeros(len(vals), np.int32)
        else:
            _, lab, centres = cv2.kmeans(vals, k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 3, cv2.KMEANS_PP_CENTERS)
            lab = lab.ravel()
        d = np.linalg.norm(vals - centres[lab], axis=1)
        if (d < 10).mean() >= 0.95:
            best = (centres, lab, d)
            break
    if best is None:
        return None
    centres, lab, d = best
    # Pixels between inks are fine only right at an edge (anti-aliasing, 1-2px). A soft glow or gradient has
    # wide in-between zones: that is not flat artwork, leave it to the other fillers.
    if len(centres) > 1:
        between = d >= 10
        if between.any():
            hits = np.zeros(len(vals), np.int32)
            for c in range(len(centres)):
                m = np.zeros(ring.shape, np.uint8)
                on = (lab == c) & ~between
                m[ys[on], xs[on]] = 1
                hits += cv2.dilate(m, np.ones((5, 5), np.uint8))[ys, xs]
            if (between & (hits < 2)).sum() > 0.01 * len(vals):
                return None
    elif (d >= 10).sum() > 0.01 * len(vals):
        return None
    # Each ink must be clearly distinct, or this is a gradient / photo after all.
    for i in range(len(centres)):
        for j in range(i + 1, len(centres)):
            if np.linalg.norm(centres[i] - centres[j]) < 18:
                return None
    # Grain: the ring's own pixel noise (robust, so anti-aliased pixels don't count), one value per pixel
    # for all channels (JPEG grain is mostly brightness; independent channels would look like colour speckle).
    ok = d < 10
    res = (raw_vals[ok] - centres[lab[ok]]).mean(axis=1) if ok.any() else np.zeros(1)
    grain = float(1.4826 * np.median(np.abs(res - np.median(res))))
    hy, hx = np.nonzero(comp)
    K = len(centres)
    if K == 1:
        idx = np.zeros(len(hx), np.int32)
    else:
        # Every known pixel of the crop gets its nearest ink; each ink's edge pixels are fitted with circles
        # and straight lines, and a hole pixel takes the ink whose shapes all contain it (smaller inks on top).
        known = unknown == 0
        dist_all = np.linalg.norm(img.astype(np.float32)[:, :, None, :] - centres[None, None], axis=3)
        lab_img = np.argmin(dist_all, axis=2)
        lab_img[~known | (dist_all.min(axis=2) > 26)] = -1  # unknown, or some other colour entirely
        votes = np.full((len(hx), K), -1, np.int8)  # -1 = this ink has no say, 0 = outside, 1 = inside
        area = [(lab_img == c).sum() for c in range(K)]
        near_hole = cv2.dilate(comp.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=max(2, comp.shape[0] // 10)) > 0
        for c in range(K):
            m = lab_img == c
            other = known & ~m
            edge = m & near_hole & (np.roll(other, 1, 0) | np.roll(other, -1, 0) | np.roll(other, 1, 1) | np.roll(other, -1, 1))
            ey, ex = np.nonzero(edge)
            pts = np.stack([ex, ey], 1).astype(np.float64)
            cy_, cx_ = np.nonzero(m & near_hole)
            ky, kx = np.nonzero(known & near_hole)
            klab = lab_img[ky, kx]
            for model in _shapes(pts):
                dist_in = _side(model, cx_, cy_)
                inside_share = (dist_in > 0).mean() if len(cx_) else 0.5
                side = 1 if inside_share >= 0.5 else -1
                # Keep only a real edge of this ink: just on its side it is this ink, just across it isn't.
                dk = _side(model, kx, ky) * side
                near_in, near_out = (dk > 1.5) & (dk < 6), (dk < -1.5) & (dk > -6)
                if near_in.sum() < 15 or near_out.sum() < 15 or (klab[near_in] == c).mean() < 0.75 or (klab[near_out] == c).mean() > 0.25:
                    continue
                v = (_side(model, hx, hy) * side > 0).astype(np.int8)
                votes[:, c] = np.where(votes[:, c] == -1, v, votes[:, c] & v)
        idx = np.full(len(hx), -1, np.int32)
        for c in sorted(range(K), key=lambda c: -area[c]):  # biggest first, smaller inks paint over it
            if (votes[:, c] == -1).all() and c != int(np.argmax(area)):
                continue
            idx[(votes[:, c] != 0)] = c
        left = idx < 0
        if left.any():
            guess = cv2.inpaint(img, (unknown > 0).astype(np.uint8), 7, cv2.INPAINT_TELEA).astype(np.float32)
            g = guess[hy[left], hx[left]]
            idx[left] = np.argmin(np.linalg.norm(g[:, None, :] - centres[None, :, :], axis=2), axis=1)
    flat = np.zeros_like(img, np.float32)
    flat[hy, hx] = centres[idx]
    # Soft (anti-aliased) edges between inks, like the original artwork.
    if K > 1:
        cover = np.zeros(img.shape[:2], np.float32)
        cover[hy, hx] = 1
        sm = cv2.GaussianBlur(flat + img.astype(np.float32) * (1 - cover[..., None]), (3, 3), 0.7)
        flat[hy, hx] = sm[hy, hx]
    noise = np.random.default_rng(7).normal(0, 1, (len(hx), 1)) * grain
    return hy, hx, np.clip(flat[hy, hx] + noise, 0, 255).astype(np.uint8)


def _flat_into(clean, part, pending, x0, y0, x1, y1, h, W, H):
    """_flat_fill on a crop around part (about one line-height of context, to see enough of each edge)."""
    cm = int(max(8, h * 0.8))
    a0, b0, a1, b1 = max(0, x0 - cm), max(0, y0 - cm), min(W, x1 + cm), min(H, y1 + cm)
    p = part[b0:b1, a0:a1].astype(bool)
    un = pending[b0:b1, a0:a1]
    ring = (cv2.dilate(p.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0) & (un == 0)
    fl = _flat_fill(clean[b0:b1, a0:a1], p, ring, un)
    if fl is None:
        return False
    hy, hx, vals = fl
    clean[b0 + hy, a0 + hx] = vals
    return True


def _fill(clean, comp_full, W, H, pending):
    """Fills one hole: fitted surface when the background is smooth, else LaMa in tiles along the line,
    so long lines are inpainted near full resolution instead of squeezed into one 512px pass.
    pending = every hole pixel not filled yet: it is never used as surroundings, and each LaMa call masks
    all of it in its window, so LaMa can't continue the rest of a word (or the line above) into the hole."""
    ys, xs = np.nonzero(comp_full)
    x, y, w, h = xs.min(), ys.min(), xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
    pad = int(max(6, h * 0.25))
    bx0, by0, bx1, by1 = max(0, x - pad), max(0, y - pad), min(W, x + w + pad), min(H, y + h + pad)
    comp = comp_full[by0:by1, bx0:bx1]
    ring = cv2.dilate(comp, np.ones((9, 9), np.uint8)) & ~pending[by0:by1, bx0:bx1] & 1
    sm = _smooth_fill(clean[by0:by1, bx0:bx1], comp.astype(bool), ring.astype(bool))
    if sm is not None:
        hy, hx, vals = sm
        clean[by0 + hy, bx0 + hx] = vals
        pending[comp_full > 0] = 0
        return "smooth"
    if _flat_into(clean, comp_full, pending, x, y, x + w, y + h, h, W, H):
        pending[comp_full > 0] = 0
        return "flat"
    # Equal tiles: a thin leftover tile (one letter) would get a tiny LaMa window that is mostly whatever
    # sits beside the line (a dark gap between cards) and paint that in.
    n = max(1, int(np.ceil(w / max(h * 2.5, 160))))
    tile = int(np.ceil(w / n))
    for tx in range(x, x + w, tile):
        sub = np.zeros_like(comp_full)
        sub[:, tx:min(x + w, tx + tile)] = comp_full[:, tx:min(x + w, tx + tile)]
        sy, sx = np.nonzero(sub)
        if not len(sx):
            continue
        # A stretch of the line can sit on a smooth surface (a card) even when the whole line doesn't.
        ly0, ly1 = max(0, sy.min() - pad), min(H, sy.max() + pad + 1)
        lx0, lx1 = max(0, sx.min() - pad), min(W, sx.max() + pad + 1)
        lsub = sub[ly0:ly1, lx0:lx1]
        lring = cv2.dilate(lsub, np.ones((9, 9), np.uint8)) & ~pending[ly0:ly1, lx0:lx1] & 1
        sm = _smooth_fill(clean[ly0:ly1, lx0:lx1], lsub.astype(bool), lring.astype(bool))
        if sm is not None:
            hy, hx, vals = sm
            clean[ly0 + hy, lx0 + hx] = vals
            pending[sub > 0] = 0
            continue
        if _flat_into(clean, sub, pending, sx.min(), sy.min(), sx.max() + 1, sy.max() + 1, h, W, H):
            pending[sub > 0] = 0
            continue
        sw, shh = sx.max() - sx.min() + 1, sy.max() - sy.min() + 1
        side = int(max(sw, shh) * 1.6 + 48)
        cx, cy = (sx.min() + sx.max()) // 2, (sy.min() + sy.max()) // 2
        x0, y0 = max(0, cx - side // 2), max(0, cy - side // 2)
        x1, y1 = min(W, x0 + side), min(H, y0 + side)
        x0, y0 = max(0, x1 - side), max(0, y1 - side)
        filled = _lama_patch(clean[y0:y1, x0:x1], pending[y0:y1, x0:x1] * 255)
        # Full strength over the hole itself (a half-blended edge would keep a faint outline of the old
        # letters), fading over 2px outside it.
        own = (sub[y0:y1, x0:x1] * 255).astype(np.uint8)
        soft = np.maximum(own, cv2.GaussianBlur(own, (5, 5), 0)).astype(np.float32)[..., None] / 255.0
        soft[(pending[y0:y1, x0:x1] > 0) & (own == 0)] = 0  # never write into another, unfilled hole
        clean[y0:y1, x0:x1] = (filled * soft + clean[y0:y1, x0:x1] * (1 - soft)).astype(np.uint8)
        pending[sub > 0] = 0
    return "lama"


def _holes(mask, clean, W, H):
    n, labels = cv2.connectedComponents(mask)
    pending = (mask > 0).astype(np.uint8)
    kinds = []
    for i in range(1, n):
        kinds.append(_fill(clean, (labels == i).astype(np.uint8), W, H, pending))
    return kinds


def _quad_mask(ln, H, W, grow=0.12):
    q = np.array(ln["quad"], np.float32)
    hgt = (np.linalg.norm(q[3] - q[0]) + np.linalg.norm(q[2] - q[1])) / 2
    c = q.mean(axis=0)
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [(q + np.sign(q - c) * max(3.0, hgt * grow)).astype(np.int32)], 1)
    return m, hgt


def erase(bgr: np.ndarray, lines: list[dict], logos: list[dict]) -> np.ndarray:
    """Two passes. Pass 1 erases each OCR box to learn which pixels are letters. Pass 2 starts again from
    the original and erases only the letters (plus their soft edge), so tags, cards, frames and photos
    right next to the words are kept, and the holes are small enough to fill sharply."""
    H, W = bgr.shape[:2]
    rough = np.zeros((H, W), np.uint8)
    for ln in lines:
        rough |= _quad_mask(ln, H, W)[0]
    for b in logos:
        x0, y0 = int(b["x"] / 100 * W) - 4, int(b["y"] / 100 * H) - 4
        x1, y1 = int((b["x"] + b["w"]) / 100 * W) + 4, int((b["y"] + b["h"]) / 100 * H) + 4
        cv2.rectangle(rough, (max(0, x0), max(0, y0)), (min(W - 1, x1), min(H - 1, y1)), 1, -1)
    rough = cv2.dilate(rough, np.ones((5, 5), np.uint8))
    pass1 = bgr.copy()
    _holes(rough, pass1, W, H)
    diff = np.abs(bgr.astype(np.int16) - pass1.astype(np.int16)).max(axis=2)
    tight = np.zeros((H, W), np.uint8)
    for ln in lines:
        qm, hgt = _quad_mask(ln, H, W, 0.3)
        inq = qm.astype(bool)
        core = _quad_mask(ln, H, W, 0.0)[0].astype(bool)
        # Low threshold + generous edge: letters often carry a soft glow or JPEG halo a few pixels wide,
        # which would otherwise stay behind as a faint ghost of the old words.
        changed = (diff > 6) & inq
        r = int(max(3, round(hgt * 0.12)))
        # The OCR box always goes (pass 1 can paint letter-like texture back on a busy card), plus the halo.
        letters = changed | core
        if core.any() and changed[core].mean() > 0.55:
            # Pass 1 erased a whole tag or button. If the tag's colour also fills the margin around the
            # words, it is a tag: keep it and erase only what isn't its colour (heavy letters fail this test).
            ys, xs = np.nonzero(core)
            tag = np.median(bgr[ys, xs].astype(np.float32), axis=0)
            far = np.linalg.norm(bgr.astype(np.float32) - tag, axis=2) > 48
            ring = inq & ~core
            if ring.any() and (~far[ring]).mean() > 0.5:
                letters = far & core
                # JPEG colour bleed around the letters (a few px of tinted tag colour) goes with them, or it
                # stays behind as a faint outline of the old words.
                tint = np.linalg.norm(bgr.astype(np.float32) - tag, axis=2) > 14
                letters |= tint & inq & (cv2.dilate(letters.astype(np.uint8), np.ones((2 * r + 3, 2 * r + 3), np.uint8)) > 0)
        m = cv2.dilate(letters.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
        # Only near this line's own box: a neighbouring shape (a tag, a frame) that pass 1 happened to touch stays.
        near = _quad_mask(ln, H, W, 0.16)[0] | cv2.dilate(letters.astype(np.uint8) & _quad_mask(ln, H, W, 0.0)[0], np.ones((2 * r + 1, 2 * r + 1), np.uint8))
        tight |= m & qm & near
    for b in logos:
        x0, y0 = max(0, int(b["x"] / 100 * W) - 4), max(0, int(b["y"] / 100 * H) - 4)
        x1, y1 = min(W, int((b["x"] + b["w"]) / 100 * W) + 4), min(H, int((b["y"] + b["h"]) / 100 * H) + 4)
        tight[y0:y1, x0:x1] |= (diff[y0:y1, x0:x1] > 14).astype(np.uint8)
    clean = bgr.copy()
    _holes(tight, clean, W, H)
    _continue_strokes(bgr, clean, tight > 0)
    return clean


def _continue_strokes(bgr, clean, hole):
    """Thin vertical strokes (frame lines, rules, borders) that the words were written across: where a
    stroke runs straight into a hole from above and out of it below, it is drawn back through the fill,
    as a difference from its surroundings, so it sits right on gradients too."""
    H, W = hole.shape
    f = bgr.astype(np.float32)
    ridge = f - cv2.blur(f, (15, 1))
    lum = ridge @ np.array([0.114, 0.587, 0.299], np.float32)
    out = clean.astype(np.float32)
    band, reach = 5, 12
    cols = np.nonzero(hole.any(axis=0))[0]
    strong = np.zeros(W, bool)
    runs = []
    for x in cols:
        col = hole[:, x]
        ys = np.nonzero(col)[0]
        starts = ys[np.r_[True, np.diff(ys) > 1]]
        ends = ys[np.r_[np.diff(ys) > 1, True]]
        for ya, yb in zip(starts, ends):
            if ya - reach < 0 or yb + reach >= H or col[ya - reach:ya].any() or col[yb + 1:yb + reach + 1].any():
                continue
            a, b = lum[ya - band:ya, x], lum[yb + 1:yb + band + 1, x]
            fa, fb = lum[ya - reach:ya - band, x], lum[yb + band + 1:yb + reach + 1, x]
            ma, mb = float(a.mean()), float(b.mean())
            # Straight on both sides (same strength further out too) and the same sign above and below.
            if ma * mb <= 0 or min(abs(ma), abs(mb)) < 8 or abs(float(fa.mean())) < 0.6 * abs(ma) or abs(float(fb.mean())) < 0.6 * abs(mb):
                continue
            runs.append((x, ya, yb))
            if min(abs(ma), abs(mb)) >= 25:
                strong[x] = True
    near = np.convolve(strong.astype(np.int32), np.ones(5, np.int32), mode="same") > 0  # stroke core within 2px
    for x, ya, yb in runs:
        if not near[x]:
            continue
        ra, rb = ridge[ya - band:ya, x].mean(axis=0), ridge[yb + 1:yb + band + 1, x].mean(axis=0)
        t = np.linspace(0, 1, yb - ya + 1, dtype=np.float32)[:, None]
        out[ya:yb + 1, x] += ra * (1 - t) + rb * t
    clean[:] = np.clip(out, 0, 255).astype(np.uint8)


# ── 3. Measure each line from original vs clean ──
def measure(bgr, clean, lines, logos):
    H, W = bgr.shape[:2]
    diff = np.abs(bgr.astype(np.int16) - clean.astype(np.int16)).sum(axis=2)
    for ln in lines:
        q = np.array(ln["quad"], np.float32)
        dx, dy = q[1] - q[0]
        ang = math.degrees(math.atan2(dy, dx))
        ln["angle"] = round(ang, 2)
        poly = np.zeros((H, W), np.uint8)
        cv2.fillPoly(poly, [q.astype(np.int32)], 255)
        ys, xs = np.nonzero((poly > 0) & (diff > 90))
        if len(xs) < 5:
            ln["skip"] = True
            continue
        cols = bgr[ys, xs]
        strong = diff[ys, xs] >= np.percentile(diff[ys, xs], 70)
        b, g, r = np.median(cols[strong], axis=0)
        ln["ink"] = "#%02x%02x%02x" % (int(r), int(g), int(b))
        coverage = len(xs) / max(1, int((poly > 0).sum()))
        if coverage > 0.55:  # text on its own coloured tag
            tag = np.array([b, g, r])
            other = cols[np.abs(cols.astype(np.int16) - tag.astype(np.int16)).sum(axis=1) > 120]
            if len(other) > 20:
                lum = other.astype(np.float32) @ np.array([0.114, 0.587, 0.299])
                tl = float(np.dot(tag, [0.114, 0.587, 0.299]))
                pick = other[lum >= np.percentile(lum, 80)] if lum.mean() > tl else other[lum <= np.percentile(lum, 20)]
                ob, og, orr = np.median(pick, axis=0)
                ln["tag"] = ln["ink"]
                ln["ink"] = "#%02x%02x%02x" % (int(orr), int(og), int(ob))
        c = q.mean(axis=0)
        a = math.radians(-ang)
        px = (xs - c[0]) * math.cos(a) - (ys - c[1]) * math.sin(a)
        py = (xs - c[0]) * math.sin(a) + (ys - c[1]) * math.cos(a)
        lo_x, hi_x = np.percentile(px, 0.5), np.percentile(px, 99.5)
        lo_y, hi_y = np.percentile(py, 1), np.percentile(py, 99)
        mid = np.array([(lo_x + hi_x) / 2, (lo_y + hi_y) / 2])
        ca, sa = math.cos(-a), math.sin(-a)
        ln["center"] = [float(c[0] + mid[0] * ca - mid[1] * sa), float(c[1] + mid[0] * sa + mid[1] * ca)]
        ln["inkW"], ln["inkH"] = float(hi_x - lo_x), float(hi_y - lo_y)
    tight = []
    for b in logos:
        x0, y0 = max(0, int(b["x"] / 100 * W) - 4), max(0, int(b["y"] / 100 * H) - 4)
        x1, y1 = min(W, int((b["x"] + b["w"]) / 100 * W) + 4), min(H, int((b["y"] + b["h"]) / 100 * H) + 4)
        ys, xs = np.nonzero(diff[y0:y1, x0:x1] > 90)
        tight.append(b if len(xs) < 5 else {"x": (x0 + xs.min()) / W * 100, "y": (y0 + ys.min()) / H * 100, "w": (xs.max() - xs.min() + 1) / W * 100, "h": (ys.max() - ys.min() + 1) / H * 100})
    return lines, tight


# ── 4. Font matching ──
def _family_of(cls: str) -> str:
    base = re.sub(r"\[.*\]", "", cls).split("-")[0]
    return re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", " ", base).strip()


_weights_cache: dict[str, dict[int, str]] = {}


def google_weights(family: str) -> dict[int, str]:
    """Which weights a Google Font has, with their TTF URLs (free CSS API, one request per family)."""
    if family in _weights_cache:
        return _weights_cache[family]
    out: dict[int, str] = {}
    url = "https://fonts.googleapis.com/css2?family=" + family.replace(" ", "+") + ":wght@" + ";".join(str(w) for w in range(100, 1000, 100))
    try:
        css = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "curl/8"}), timeout=30).read().decode()
        for w, u in re.findall(r"font-weight:\s*(\d+);[^}]*?url\((https://[^)]+\.ttf)\)", css, re.S):
            out[int(w)] = u
    except Exception:
        try:  # single-weight families reject a weight list
            css = urllib.request.urlopen(urllib.request.Request("https://fonts.googleapis.com/css2?family=" + family.replace(" ", "+"), headers={"User-Agent": "curl/8"}), timeout=30).read().decode()
            for w, u in re.findall(r"font-weight:\s*(\d+);[^}]*?url\((https://[^)]+\.ttf)\)", css, re.S):
                out[int(w)] = u
        except Exception:
            pass
    _weights_cache[family] = out
    return out


def google_ttf(family: str, weight: int) -> str | None:
    u = google_weights(family).get(weight)
    if not u:
        return None
    path = os.path.join(FONT_CACHE, re.sub(r"\W+", "_", f"{family}_{weight}") + ".ttf")
    try:
        return _download(u, path)
    except Exception:
        return None


def _line_alpha(bgr, clean, ln, pad=0.25):
    """The line's letters, rotated level, as anti-aliased coverage 0..1."""
    cx, cy = ln["center"]
    W2, H2 = int(ln["inkW"] * (1 + pad) + 8), int(ln["inkH"] * (1 + pad * 2) + 8)
    M = cv2.getRotationMatrix2D((cx, cy), ln["angle"], 1.0)
    M[0, 2] += W2 / 2 - cx
    M[1, 2] += H2 / 2 - cy
    warp = lambda im: cv2.warpAffine(im, M, (W2, H2), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    # Colour distance (a green word on white differs from it far more in colour than in brightness), and
    # "full ink" measured locally, about a letter-height wide: in a two-colour line each word is judged
    # against its own contrast, so a light-coloured word isn't read as faint, thin letters.
    d = np.linalg.norm(warp(bgr.astype(np.float32)) - warp(clean.astype(np.float32)), axis=2) / 1.732
    col = np.where(d.max(axis=0) > 20, d.max(axis=0) * 0.95, 0).astype(np.float32)
    k = max(3, int(ln["inkH"]) | 1)
    full = cv2.dilate(col[None, :], np.ones((1, 2 * k + 1), np.uint8))[0]
    glob = np.percentile(d[d > 20], 90) if (d > 20).any() else 1.0
    full = np.where(full > 0, np.maximum(full, glob * 0.35), glob)
    alpha = np.clip(d / np.maximum(8.0, full)[None, :], 0, 1)
    rgb = warp(bgr.astype(np.float32)).astype(np.uint8)
    return alpha, rgb


def _main_ink(alpha):
    """Drops stray marks beside the words (a nearby edge the eraser touched), so the ink box is the words' own."""
    m = alpha > 0.5
    rows = np.nonzero(m.any(axis=1))[0]
    if not len(rows):
        return alpha
    th = rows[-1] - rows[0] + 1
    cols = m.any(axis=0)
    xs = np.nonzero(cols)[0]
    groups, start, prev = [], xs[0], xs[0]
    for x in xs[1:]:
        if x - prev > max(4, 0.6 * th):
            groups.append((start, prev))
            start = x
        prev = x
    groups.append((start, prev))
    if len(groups) == 1:
        return alpha
    mass = [float(alpha[:, a:b + 1].sum()) for a, b in groups]
    # Keep the run of groups around the heaviest one; a lone thin sliver at either end is not part of the line.
    k = int(np.argmax(mass))
    lo, hi = k, k
    while lo > 0 and mass[lo - 1] > 0.04 * mass[k] * (groups[lo - 1][1] - groups[lo - 1][0] + 1) / max(1, groups[k][1] - groups[k][0] + 1) * 3 and (groups[lo - 1][1] - groups[lo - 1][0]) > 0.15 * th:
        lo -= 1
    while hi < len(groups) - 1 and mass[hi + 1] > 0.04 * mass[k] * (groups[hi + 1][1] - groups[hi + 1][0] + 1) / max(1, groups[k][1] - groups[k][0] + 1) * 3 and (groups[hi + 1][1] - groups[hi + 1][0]) > 0.15 * th:
        hi += 1
    out = np.zeros_like(alpha)
    out[:, groups[lo][0]:groups[hi][1] + 1] = alpha[:, groups[lo][0]:groups[hi][1] + 1]
    return out


def _word_colours(alpha, rgb, text, ink_h):
    """Colour of each word, when a designer used more than one in a line ("AI" grey + "isn't your" black).
    Words are split at column gaps; only returned when the gaps match the OCR word count and colours differ."""
    words = text.split()
    if len(words) < 2:
        return None
    cols = (alpha > 0.5).any(axis=0)
    xs = np.nonzero(cols)[0]
    if not len(xs):
        return None
    # Every run of empty columns inside the line; the words split at the widest ones. (Letter-spaced capitals
    # leave small gaps between letters too, so the gaps can't simply be counted.)
    gaps, run = [], 0
    for x in range(xs[0], xs[-1] + 1):
        if cols[x]:
            if run:
                gaps.append((run, x - run, x))
            run = 0
        else:
            run += 1
    k = len(words) - 1
    if len(gaps) < k:
        return None
    gaps.sort(key=lambda g: -g[0])
    chosen, rest = gaps[:k], gaps[k:]
    if chosen[-1][0] < max(2, ink_h * 0.15) or (rest and chosen[-1][0] < rest[0][0] * 1.25):
        return None
    cuts = sorted((a, b) for _, a, b in chosen)
    segs, start = [], xs[0]
    for a, b in cuts:
        segs.append((start, a))
        start = b
    segs.append((start, xs[-1] + 1))
    out = []
    for a, b in segs:
        m = alpha[:, a:b] > 0.8
        if m.sum() < 8:
            return None
        bb, gg, rr = np.median(rgb[:, a:b][m], axis=0)
        out.append((int(rr), int(gg), int(bb)))
    ref = np.array(out[0])
    if all(np.linalg.norm(np.array(c) - ref) < 45 for c in out):
        return None
    return [{"color": "#%02x%02x%02x" % c} for c in out]


def _classify(alpha) -> list[tuple[str, float]]:
    ys, xs = np.nonzero(alpha > 0.5)
    m = alpha[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    img = (255 - m * 255).astype(np.uint8)
    s = 280 / max(img.shape)
    img = cv2.resize(img, (max(1, int(img.shape[1] * s)), max(1, int(img.shape[0] * s))), interpolation=cv2.INTER_AREA)
    canvas = np.full((320, 320), 255, np.uint8)
    y0, x0 = (320 - img.shape[0]) // 2, (320 - img.shape[1]) // 2
    canvas[y0:y0 + img.shape[0], x0:x0 + img.shape[1]] = img
    x = np.repeat(canvas[None].astype(np.float32) / 255.0, 3, axis=0)
    x = (x - np.array([0.485, 0.456, 0.406])[:, None, None]) / np.array([0.229, 0.224, 0.225])[:, None, None]
    logits = _fc.run(None, {"input": x[None].astype(np.float32)})[0][0]
    p = np.exp(logits - logits.max())
    p /= p.sum()
    out, seen = [], set()
    for i in np.argsort(-p):
        fam = _family_of(_classes[i])
        if fam not in seen:
            seen.add(fam)
            out.append((fam, float(p[i])))
        if len(out) >= 4:
            break
    return out


SS = 4  # supersampling: candidates are drawn 4x and box-filtered down, so their edges blur like real pixels


def _advances(text, f, tracking_px):
    """Pen positions with pair kerning (cumulative widths include the font's kerning) plus tracking."""
    xs, prev = [], 0.0
    for i in range(len(text)):
        xs.append(prev + i * tracking_px)
        prev = f.getlength(text[:i + 1])
    return xs, prev + max(0, len(text) - 1) * tracking_px


_fonts: dict = {}


def _font(ttf, px):
    k = (ttf, px)
    if k not in _fonts:
        if len(_fonts) > 4000:
            _fonts.clear()
        _fonts[k] = ImageFont.truetype(ttf, px)
    return _fonts[k]


def _raster(text, ttf, px, tracking):
    """Big crisp coverage of the text (px is the drawing size), cropped to the ink."""
    f = _font(ttf, px)
    xs, total = _advances(text, f, tracking * px)
    im = Image.new("L", (int(total + px) + 20, int(px * 1.8) + 20), 0)
    d = ImageDraw.Draw(im)
    for ch, x in zip(text, xs):
        d.text((10 + x, 10), ch, font=f, fill=255)
    a = np.asarray(im, np.float32) / 255.0
    ys, xs2 = np.nonzero(a > 0.5)
    return a[ys.min():ys.max() + 1, xs2.min():xs2.max() + 1] if len(xs2) else None


def _render(text, ttf, px, tracking):
    return _raster(text, ttf, px, tracking)


def _at_height(big, th):
    """The big raster scaled so its ink is exactly th pixels tall (area filter = real anti-aliasing)."""
    s = th / big.shape[0]
    return cv2.resize(big, (max(1, int(round(big.shape[1] * s))), th), interpolation=cv2.INTER_AREA)


CMP_H = 40  # comparison height: big headlines are compared at this height, small text at its own


def _compare(R, T):
    """Shape agreement between a candidate (R) and the real ink (T), both exactly the line's height.
    - Compared in short windows (two letter-heights wide), each allowed to slide a little, so a tiny
      difference in spacing doesn't add up along a long headline and hide a perfect letterform match.
    - The target was seen through blur (JPEG, resizing), so the candidate is blurred by a few amounts
      and the best one counts. Correlation ignores contrast, so faint thin strokes can't pass for bold.
    - Minus a penalty for a different overall width."""
    h = T.shape[0]
    if h > CMP_H:
        s = CMP_H / h
        T = cv2.resize(T, (max(1, int(round(T.shape[1] * s))), CMP_H), interpolation=cv2.INTER_AREA)
        R = cv2.resize(R, (max(1, int(round(R.shape[1] * s))), CMP_H), interpolation=cv2.INTER_AREA)
        h = CMP_H
    width = abs(R.shape[1] - T.shape[1]) / T.shape[1]
    ww = max(8, 2 * h)
    slide = max(2, int(round(h * 0.12)))
    pad = slide + 2
    Rb = np.zeros((h + 4, R.shape[1] + 2 * pad), np.float32)
    Rb[2:2 + h, pad:pad + R.shape[1]] = R
    best = -1.0
    for sg in (0, 0.55, 0.9, 1.3):
        Rs = cv2.GaussianBlur(Rb, (0, 0), sg) if sg else Rb
        tot, wsum = 0.0, 0.0
        for x in range(0, max(1, T.shape[1] - ww // 2), max(4, ww // 2)):
            tw = T[:, x:x + ww]
            ink = float(tw.sum())
            if tw.shape[1] < 4 or ink < 1.0 or tw.std() < 1e-3:
                continue
            x0 = x + pad - slide
            strip = Rs[:, max(0, x0):x0 + tw.shape[1] + 2 * slide]
            if strip.shape[1] < tw.shape[1] or strip.shape[0] < tw.shape[0]:
                v = -1.0
            else:
                v = float(cv2.matchTemplate(strip, tw, cv2.TM_CCOEFF_NORMED).max())
            tot += v * ink
            wsum += ink
        if wsum:
            best = max(best, tot / wsum)
    return best - 1.2 * width


def _fit(text, tgt, ttf, quick=False):
    """Font size, letter-spacing and score for one family+weight on one line of ink (tgt, coverage 0..1).
    Letter-spacing is solved so the line has the measured width, then refined by eye (shape score)."""
    th, tw = tgt.shape
    if th < 4 or tw < 4:
        return None
    n = len(text)
    big_px = max(24, min(400, int(th * (2 if quick else SS) * 1.25)))
    probe = _raster(text, ttf, big_px, 0.0)
    if probe is None:
        return None
    scale = th / probe.shape[0]          # big raster px -> target px
    px = big_px * scale                  # drawing size in source pixels
    if n > 1:
        t0 = (tw / scale - probe.shape[1]) / (big_px * (n - 1))
    else:
        t0 = 0.0
    t0 = float(np.clip(t0, -0.15, 0.6))
    best = None
    for dt in ([0.0] if quick else [-0.03, -0.015, 0.0, 0.015, 0.03]):
        t = t0 + dt
        big = _raster(text, ttf, big_px, t)
        if big is None:
            continue
        R = _at_height(big, th)
        # Weight check: shape correlation ignores contrast, so on small text a blurred bolder weight can
        # correlate as well as the right one. Total ink (blur keeps it) tells them apart.
        mass = float(R.sum()) / max(1e-6, float(tgt.sum()))
        sc = _compare(R, tgt) - 0.25 * max(0.0, abs(t) - 0.08) - 0.3 * max(0.0, abs(math.log(max(mass, 1e-3))) - 0.1)
        if best is None or sc > best[0]:
            best = (sc, t)
    if best is None:
        return None
    return {"px": max(6, int(round(px))), "tracking": round(best[1], 3), "score": round(best[0], 3)}


def _fix_spaces(text, tgt):
    """OCR often drops the spaces around symbols ("1Card=1Minute"); put them back when the ink shows gaps."""
    cols = (tgt > 0.5).any(axis=0)
    xs = np.nonzero(cols)[0]
    if not len(xs):
        return text
    gaps, run = 0, 0
    for x in range(xs[0], xs[-1] + 1):
        if not cols[x]:
            run += 1
        else:
            if run >= max(3, tgt.shape[0] * 0.22):
                gaps += 1
            run = 0
    if gaps <= text.count(" "):
        return text
    spaced = re.sub(r"(?<=\S)\s*([=•·|&–—])\s*(?=\S)", r" \1 ", text).strip()
    spaced = re.sub(r"(?<=[0-9])(?=[A-Za-z])", " ", spaced) if gaps > spaced.count(" ") else spaced
    return re.sub(r"\s+", " ", spaced)


_EXTRA = [0x20A6, 0x20AC, 0x2019, 0x2018, 0x201C, 0x201D, 0x2013, 0x2014, 0x2022, 0x2026, 0x00A3]


def font_metrics(family: str, weight: int) -> dict:
    """Advance widths in em for Latin text, so Knotfy's renderer can auto-fit this font without the file."""
    ttf = google_ttf(family, weight)
    if not ttf:
        return {}
    # BASIC layout: plain advance widths. The Space's raqm layout crashes on some fonts and control
    # characters ("raqm_layout() failed"), which took the whole ingest down with it.
    f = ImageFont.truetype(ttf, 1000, layout_engine=ImageFont.Layout.BASIC)

    def adv(cp: int) -> float:
        try:
            return round(f.getlength(chr(cp)) / 1000, 3)
        except Exception:
            return 0.0

    w = {str(cp): adv(cp) for cp in [c for c in range(32, 256) if not 127 <= c < 160] + _EXTRA}
    letters = [w[str(c)] for c in range(97, 123)]
    return {"w": w, "avg": round(sum(letters) / len(letters), 3)}


# Fonts real posters and Canva templates use most. Always tried, so a weak classifier guess on small
# text can't push the match onto a novelty font; the pixel fit is the judge.
CURATED = [
    "Inter", "Inter Tight", "Geist", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "DM Sans", "Manrope",
    "Plus Jakarta Sans", "Archivo", "Archivo Black", "Work Sans", "Rubik", "Nunito", "Outfit", "Urbanist", "Sora",
    "Space Grotesk", "Figtree", "Lexend", "Raleway", "Oswald", "Bebas Neue", "Anton", "League Spartan", "Barlow",
    "Kanit", "Josefin Sans", "Quicksand", "Mulish", "Karla", "IBM Plex Sans", "Source Sans 3", "Onest", "Red Hat Display",
    "Playfair Display", "Lora", "Merriweather", "DM Serif Display", "Fraunces", "Libre Baskerville", "Cormorant Garamond",
    "Abril Fatface", "Pacifico", "Caveat", "Dancing Script", "Great Vibes",
    # Lookalikes of the commercial fonts Pinterest/Canva designs use most (Helvetica/Arial, Gotham, Futura, Trajan, Didot…)
    "Arimo", "Tinos", "Libre Franklin", "Public Sans", "Jost", "Albert Sans", "Be Vietnam Pro", "Hanken Grotesk",
    "Nunito Sans", "Roboto Condensed", "Barlow Condensed", "Syne", "Unbounded", "Bricolage Grotesque",
    "Cinzel", "Marcellus", "Bodoni Moda", "Prata", "Tenor Sans", "EB Garamond", "Cormorant", "Instrument Serif", "Gloock", "Italiana", "Forum",
]


# Families that are placeholders or symbols, never real poster text.
NOT_TEXT = re.compile(r"Redacted|Barcode|Blokk|Flow (Block|Circular|Rounded)|Adobe Blank|Noto Color|Material|Icons|Wingding|Bungee Outline", re.I)


def prefetch_curated():
    """Download every weight of the curated fonts (run at Docker build time)."""
    for fam in CURATED:
        for w in google_weights(fam):
            google_ttf(fam, w)


def match_fonts(bgr, clean, lines, canvas_scale: float):
    """Adds `typo` to each line: Google family, weight, size (px on the 1080 canvas), tracking (em), colours top/bottom."""
    for ln in lines:
        if ln.get("skip"):
            continue
        alpha, rgb = _line_alpha(bgr, clean, ln)
        alpha = _main_ink(alpha)
        ys, xs = np.nonzero(alpha > 0.5)
        if len(xs) < 30:
            continue
        tgt = alpha[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        text = _fix_spaces(ln["text"].strip(), tgt)
        ln["text"] = text
        # Exact ink box in the line's own frame, relative to its centre (the swap renderer lands the new words on it).
        h2, w2 = alpha.shape
        ln["box"] = [float(xs.min() - w2 / 2), float(ys.min() - h2 / 2), float(xs.max() + 1 - w2 / 2), float(ys.max() + 1 - h2 / 2)]
        ln["words"] = _word_colours(alpha, rgb, text, tgt.shape[0])
        best = None
        cands = _classify(alpha)
        # Classifier ideas are only trusted on letters big enough to read; the curated set is always in.
        big = tgt.shape[0] >= 36
        pool = [(f, p) for f, p in cands if (big or p > 0.25) and not NOT_TEXT.search(f)] + [(f, 0.0) for f in CURATED if f not in {c for c, _ in cands}]
        # Pass 1: every family x weight, rendered once at matched height, no spacing search.
        ranked = []
        for fam, p in pool:
            for wgt in sorted(google_weights(fam)):
                ttf = google_ttf(fam, wgt)
                r = ttf and _fit(text, tgt, ttf, quick=True)
                if r:
                    ranked.append((r["score"], fam, wgt, p, ttf))
        # Pass 2: full spacing search on the eight best.
        # Near-ties go to the fonts designers actually use (the curated list) over rarer lookalikes.
        prior = lambda fam: 0.015 if fam in CURATED else 0.0
        for _, fam, wgt, p, ttf in sorted(ranked, reverse=True)[:8]:
            r = _fit(text, tgt, ttf)
            if r and (best is None or r["score"] + prior(fam) > best["score"] + prior(best["family"])):
                best = {**r, "family": fam, "weight": wgt, "p": round(p, 3)}
        cols = rgb[ys, xs]
        top, bot = cols[ys < np.percentile(ys, 30)], cols[ys > np.percentile(ys, 70)]
        hexc = lambda c: "#%02x%02x%02x" % tuple(int(v) for v in np.median(c, axis=0)[::-1])
        if best:
            best["size"] = round(best.pop("px") * canvas_scale)
            best["top"] = hexc(top) if len(top) else ln.get("ink")
            best["bottom"] = hexc(bot) if len(bot) else ln.get("ink")
            best["candidates"] = [f for f, _ in cands]
            best["metrics"] = font_metrics(best["family"], best["weight"])
        ln["typo"] = best
        ln["_fit"] = (tgt, text)
    # Consistency: a poster uses one to three families. The families that carry the most (score x area)
    # are tried on every other line, and win when they fit about as well (a near-tie is usually the same font).
    votes: dict[str, float] = {}
    for l in lines:
        t = l.get("typo")
        if t and "_fit" in l:
            votes[t["family"]] = votes.get(t["family"], 0.0) + max(0.0, t["score"]) * math.sqrt(l["_fit"][0].size)
    top = [f for f, v in sorted(votes.items(), key=lambda kv: -kv[1])[:3]]
    for ln in lines:
        t = ln.get("typo")
        if not t or "_fit" not in ln:
            continue
        tgt, text = ln["_fit"]
        alt = None
        for fam in top:
            if fam == t["family"]:
                continue
            for wgt in sorted(google_weights(fam)):
                ttf = google_ttf(fam, wgt)
                r = ttf and _fit(text, tgt, ttf)
                if r and (alt is None or r["score"] > alt[0]["score"]):
                    alt = (r, fam, wgt)
        if alt and alt[0]["score"] >= t["score"] - 0.06 and votes.get(alt[1], 0) > votes.get(t["family"], 0):
            r, fam, wgt = alt
            t.update({"family": fam, "weight": wgt, "size": round(r["px"] * canvas_scale), "tracking": r["tracking"], "score": r["score"], "metrics": font_metrics(fam, wgt), "consistent": True})
    for ln in lines:
        ln.pop("_fit", None)
    return lines


def ingest(bgr: np.ndarray, logos: list[dict] | None = None) -> dict:
    t0 = time.time()
    logos = logos or []
    lines = find_lines(bgr)
    t1 = time.time()
    clean = erase(bgr, lines, logos)
    t2 = time.time()
    lines, tight = measure(bgr, clean, lines, logos)
    lines = match_fonts(bgr, clean, lines, 1080 / bgr.shape[1])
    t3 = time.time()
    return {"w": bgr.shape[1], "h": bgr.shape[0], "lines": lines, "logos": tight, "clean": clean,
            "timing": {"ocr": round(t1 - t0, 2), "erase": round(t2 - t1, 2), "fonts": round(t3 - t2, 2), "total": round(t3 - t0, 2)}}
