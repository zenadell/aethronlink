"""Checks a deployed poster-tools Space end to end, using only the Python standard library.

usage: python3 check_space.py POSTER_IMAGE [SPACE_URL]
Asks for POSTER_TOOLS_KEY and HF_TOKEN without echoing them (or reads them from the environment).
Writes the clean plate next to the image as <name>-clean.png and prints each line's matched font.
"""
import base64
import getpass
import json
import os
import sys
import time
import urllib.request

img = sys.argv[1]
url = (sys.argv[2] if len(sys.argv) > 2 else os.environ.get("POSTER_TOOLS_URL", "https://temple2025-knotfy-poster-tools.hf.space")).rstrip("/")
key = os.environ.get("POSTER_TOOLS_KEY") or getpass.getpass("POSTER_TOOLS_KEY (hidden): ")
token = os.environ.get("HF_TOKEN") or getpass.getpass("HF_TOKEN read token (hidden): ")
auth = {"Authorization": f"Bearer {token}"} if token else {}


def call(api, data, timeout=600):
    req = urllib.request.Request(f"{url}/gradio_api/call/{api}", data=json.dumps({"data": data}).encode(), headers={"Content-Type": "application/json", **auth})
    event = json.load(urllib.request.urlopen(req, timeout=120))["event_id"]
    stream = urllib.request.urlopen(urllib.request.Request(f"{url}/gradio_api/call/{api}/{event}", headers=auth), timeout=timeout).read().decode()
    kind = [l for l in stream.splitlines() if l.startswith("event:")][-1].split(":", 1)[1].strip()
    payload = [l for l in stream.splitlines() if l.startswith("data:")][-1][5:].strip()
    if kind != "complete":
        raise SystemExit(f"{api} failed: {payload}")
    return json.loads(payload)[0]


t = time.time()
print("gpu_ping:", call("gpu_ping", [key]), f"({time.time() - t:.1f}s)")
t = time.time()
out = json.loads(call("ingest", [base64.b64encode(open(img, "rb").read()).decode(), "[]", key]))
print(f"ingest: {time.time() - t:.1f}s total, inside the Space: {out['timing']}")
for line in out["lines"]:
    typo = line.get("typo") or {}
    match = f"{typo.get('family')} {typo.get('weight')} ({round(typo.get('score', 0) * 100)}%)" if typo else "-"
    print(f"  {line['text'][:34]:34s} {match}")
clean = os.path.splitext(img)[0] + "-clean.png"
open(clean, "wb").write(base64.b64decode(out["clean"]))
print("clean plate saved:", clean)
