"""Hugging Face Space entry point (Gradio SDK, free on a ZeroGPU Space).

Exposes one API endpoint, `ingest`, for Knotfy's admin upload. The pipeline runs on the Space's CPU,
so it uses none of the daily GPU quota. Call it with the key you set as the POSTER_TOOLS_KEY secret.
"""
import base64
import hashlib
import hmac
from collections import OrderedDict
import json
import os
import time

import cv2
import gradio as gr
import numpy as np
import spaces  # preinstalled on Hugging Face Spaces; a no-op decorator anywhere else

import pipeline

KEY = os.environ.get("POSTER_TOOLS_KEY", "")

# Finished results, by image. A big poster can take longer than Knotfy is allowed to wait (about 5 min
# on Vercel); the run still finishes here, and the retry (queued behind it) gets this answer at once.
_done: "OrderedDict[str, str]" = OrderedDict()


def ingest(image_b64: str, logos_json: str, key: str) -> str:
    """Poster image (base64) + logo boxes (JSON, % of image) → JSON with clean plate (base64 PNG), lines, fonts."""
    if not KEY or not hmac.compare_digest(key or "", KEY):
        raise gr.Error("bad key")
    raw = base64.b64decode(image_b64.split(",")[-1])
    sig = hashlib.sha1(raw + (logos_json or "").encode()).hexdigest()
    if sig in _done:
        _done.move_to_end(sig)
        print("[ingest] cached", flush=True)
        return _done[sig]
    bgr = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if bgr is None:
        raise gr.Error("not an image")
    if max(bgr.shape[:2]) > 2200:
        s = 2200 / max(bgr.shape[:2])
        bgr = cv2.resize(bgr, (int(bgr.shape[1] * s), int(bgr.shape[0] * s)), interpolation=cv2.INTER_AREA)
    t0 = time.time()
    print(f"[ingest] start {bgr.shape[1]}x{bgr.shape[0]}", flush=True)
    out = pipeline.ingest(bgr, json.loads(logos_json or "[]"))
    print(f"[ingest] done in {time.time() - t0:.1f}s: {out.get('timing')}", flush=True)
    ok, png = cv2.imencode(".png", out.pop("clean"))
    out["clean"] = base64.b64encode(png.tobytes()).decode()
    res = json.dumps(out)
    _done[sig] = res
    while len(_done) > 24:
        _done.popitem(last=False)
    return res


@spaces.GPU(duration=10)
def gpu_ping(key: str) -> str:
    """ZeroGPU Spaces must declare at least one GPU function at start-up. This is that slot; the
    lettering model (rewriting drawn headlines) will live here. Key-protected so nobody burns the quota."""
    if not KEY or not hmac.compare_digest(key or "", KEY):
        raise gr.Error("bad key")
    return "ok"


with gr.Blocks(title="Knotfy poster tools") as demo:
    gr.Markdown("Knotfy poster tools. API only: Knotfy's admin upload calls `/ingest`.")
    gr.api(ingest, api_name="ingest")
    gr.api(gpu_ping, api_name="gpu_ping")

# Fonts that real posters use: fetched once at start-up so the first upload is fast.
pipeline.prefetch_curated()

if __name__ == "__main__":
    demo.queue(default_concurrency_limit=1).launch()
