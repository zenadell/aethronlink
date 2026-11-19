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


def erase(bgr: np.ndarray, lines: list[dict], logos: list[dict]) -> np.ndarray:
    H, W = bgr.shape[:2]
    mask = np.zeros((H, W), np.uint8)
    for ln in lines:
        q = np.array(ln["quad"], np.float32)
        hgt = (np.linalg.norm(q[3] - q[0]) + np.linalg.norm(q[2] - q[1])) / 2
        c = q.mean(axis=0)
        grown = q + np.sign(q - c) * max(3.0, hgt * 0.12)
        cv2.fillPoly(mask, [grown.astype(np.int32)], 255)
    for b in logos:
        x0, y0 = int(b["x"] / 100 * W) - 4, int(b["y"] / 100 * H) - 4
        x1, y1 = int((b["x"] + b["w"]) / 100 * W) + 4, int((b["y"] + b["h"]) / 100 * H) + 4
        cv2.rectangle(mask, (max(0, x0), max(0, y0)), (min(W - 1, x1), min(H - 1, y1)), 255, -1)
    mask = cv2.dilate(mask, np.ones((5, 5), np.uint8), iterations=1)
    clean = bgr.copy()
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    for i in range(1, n):
        x, y, w, h = stats[i][:4]
        side = int(max(w, h) * 1.6 + 48)
        cx, cy = x + w // 2, y + h // 2
        x0, y0 = max(0, cx - side // 2), max(0, cy - side // 2)
        x1, y1 = min(W, x0 + side), min(H, y0 + side)
        x0, y0 = max(0, x1 - side), max(0, y1 - side)
        region = (labels[y0:y1, x0:x1] == i).astype(np.uint8) * 255
        filled = _lama_patch(clean[y0:y1, x0:x1], region)
        soft = cv2.GaussianBlur(region, (5, 5), 0).astype(np.float32)[..., None] / 255.0
        clean[y0:y1, x0:x1] = (filled * soft + clean[y0:y1, x0:x1] * (1 - soft)).astype(np.uint8)
    return clean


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
    Y = lambda im: im.astype(np.float32) @ np.array([0.114, 0.587, 0.299], np.float32)
    cx, cy = ln["center"]
    W2, H2 = int(ln["inkW"] * (1 + pad) + 8), int(ln["inkH"] * (1 + pad * 2) + 8)
    M = cv2.getRotationMatrix2D((cx, cy), ln["angle"], 1.0)
    M[0, 2] += W2 / 2 - cx
    M[1, 2] += H2 / 2 - cy
    warp = lambda im: cv2.warpAffine(im, M, (W2, H2), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    d = np.abs(warp(Y(bgr)) - warp(Y(clean)))
    full = np.percentile(d[d > 20], 90) if (d > 20).any() else 1.0
    alpha = np.clip(d / max(8.0, full), 0, 1)
    rgb = warp(bgr.astype(np.float32)).astype(np.uint8)
    return alpha, rgb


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


def _render(text, ttf, px, tracking):
    f = ImageFont.truetype(ttf, px)
    widths = [f.getlength(ch) for ch in text]
    total = int(sum(widths) + tracking * px * max(0, len(text) - 1)) + px
    im = Image.new("L", (total + 20, int(px * 1.7) + 20), 0)
    d = ImageDraw.Draw(im)
    x = 10
    for ch, w in zip(text, widths):
        d.text((x, 10), ch, font=f, fill=255)
        x += w + tracking * px
    a = np.array(im).astype(np.float32) / 255.0
    ys, xs = np.nonzero(a > 0.5)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(xs) else None


def _ncc(a, b):
    h, w = max(a.shape[0], b.shape[0]), max(a.shape[1], b.shape[1])
    A = np.zeros((h, w), np.float32)
    B = np.zeros((h, w), np.float32)
    A[:a.shape[0], :a.shape[1]] = a
    B[:b.shape[0], :b.shape[1]] = b
    A -= A.mean()
    B -= B.mean()
    return float((A * B).sum() / (np.sqrt((A * A).sum() * (B * B).sum()) + 1e-6))


NORM_H = 64  # compare letter shapes at a common height, so tiny text is judged as fairly as big text


def _norm(a, h=NORM_H):
    return cv2.resize(a, (max(1, int(round(a.shape[1] * h / a.shape[0]))), h), interpolation=cv2.INTER_AREA)


def _score(rendered, target):
    """Best normalised correlation over small horizontal/vertical shifts, minus a width-mismatch penalty."""
    R, T = _norm(rendered), _norm(target)
    pad = 8
    big = np.zeros((NORM_H + 2 * pad, max(R.shape[1], T.shape[1]) + 2 * pad + int(0.12 * T.shape[1])), np.float32)
    big[pad:pad + NORM_H, pad:pad + T.shape[1]] = T
    if R.shape[1] > big.shape[1]:
        return -1.0
    corr = cv2.matchTemplate(big, R.astype(np.float32), cv2.TM_CCOEFF_NORMED).max()
    return float(corr) - 1.2 * abs(R.shape[1] - T.shape[1]) / T.shape[1]


def _fit(text, tgt, ttf, quick=False):
    th, tw = tgt.shape
    probe = _render(text, ttf, 80, 0)
    if probe is None:
        return None
    px = max(6, int(round(80 * th / probe.shape[0])))  # font size giving the same letter height (source px)
    big_px = max(24, int(round(80 * NORM_H * 1.5 / probe.shape[0])))  # render large for clean shapes
    best = None
    for track in ([0.0] if quick else np.linspace(-0.08, 0.24, 17)):
        m = _render(text, ttf, big_px, float(track))
        if m is None:
            continue
        score = _score(m, tgt)
        if best is None or score > best[0]:
            best = (score, float(track))
    return None if best is None else {"px": px, "tracking": round(best[1], 3), "score": round(best[0], 3)}


_EXTRA = [0x20A6, 0x20AC, 0x2019, 0x2018, 0x201C, 0x201D, 0x2013, 0x2014, 0x2022, 0x2026, 0x00A3]


def font_metrics(family: str, weight: int) -> dict:
    """Advance widths in em for Latin text, so Knotfy's renderer can auto-fit this font without the file."""
    ttf = google_ttf(family, weight)
    if not ttf:
        return {}
    f = ImageFont.truetype(ttf, 1000)
    w = {str(cp): round(f.getlength(chr(cp)) / 1000, 3) for cp in list(range(32, 256)) + _EXTRA}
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
        ys, xs = np.nonzero(alpha > 0.5)
        if len(xs) < 30:
            continue
        tgt = alpha[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        text = ln["text"].strip()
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
        # Pass 2: full spacing search on the five best.
        for _, fam, wgt, p, ttf in sorted(ranked, reverse=True)[:5]:
            r = _fit(text, tgt, ttf)
            if r and (best is None or r["score"] > best["score"]):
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
    # Consistency: posters use one or two families. Weak matches are re-fitted against families
    # already confirmed elsewhere on the same poster, and switch when that is at least as good.
    sure = {(l["typo"]["family"]) for l in lines if l.get("typo") and l["typo"]["score"] >= 0.8}
    for ln in lines:
        t = ln.get("typo")
        if not t or t["score"] >= 0.8 or not sure or "_fit" not in ln:
            continue
        tgt, text = ln["_fit"]
        alt = None
        for fam in sure:
            for wgt in sorted(google_weights(fam)):
                ttf = google_ttf(fam, wgt)
                r = ttf and _fit(text, tgt, ttf)
                if r and (alt is None or r["score"] > alt[0]["score"]):
                    alt = (r, fam, wgt)
        if alt and alt[0]["score"] >= t["score"] - 0.05:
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
