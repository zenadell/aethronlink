"""FastAPI wrapper for self-hosting the Knotfy poster pipeline (any Python server, or your own Mac).

POST /ingest  (header x-poster-tools-key)  {"image": "<base64>", "logos": [{"x","y","w","h"} in %]}
→ {"w","h","clean": "<base64 png>", "lines": [...], "logos": [...], "timing": {...}}
"""
import base64
import os

import cv2
import numpy as np
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

import pipeline

app = FastAPI(title="Knotfy poster tools")
KEY = os.environ.get("POSTER_TOOLS_KEY", "")


class Box(BaseModel):
    x: float
    y: float
    w: float
    h: float


class IngestIn(BaseModel):
    image: str
    logos: list[Box] = []


@app.get("/")
def health():
    return {"ok": True, "service": "knotfy-poster-tools"}


@app.post("/ingest")
def ingest(body: IngestIn, x_poster_tools_key: str = Header(default="")):
    if not KEY or x_poster_tools_key != KEY:
        raise HTTPException(status_code=401, detail="bad key")
    raw = base64.b64decode(body.image.split(",")[-1])
    bgr = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if bgr is None:
        raise HTTPException(status_code=400, detail="not an image")
    if max(bgr.shape[:2]) > 2200:
        s = 2200 / max(bgr.shape[:2])
        bgr = cv2.resize(bgr, (int(bgr.shape[1] * s), int(bgr.shape[0] * s)), interpolation=cv2.INTER_AREA)
    out = pipeline.ingest(bgr, [b.model_dump() for b in body.logos])
    ok, png = cv2.imencode(".png", out.pop("clean"))
    out["clean"] = base64.b64encode(png.tobytes()).decode()
    return out
