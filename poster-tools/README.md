---
title: Knotfy Poster Tools
emoji: 🧩
colorFrom: green
colorTo: gray
sdk: gradio
sdk_version: 6.32.0
python_version: "3.12"
app_file: app.py
pinned: false
---

# Knotfy poster tools

Turns an uploaded poster into a clean plate plus measured typography, so Knotfy can swap the words
without touching anything else. Admin-only, once per template; sellers never wait on it.

- **OCR**: RapidOCR (PaddleOCR models) finds each text line and its angle.
- **Erase**: LaMa (ONNX, Apache-2.0) rebuilds the background under the text and logo marks.
- **Fonts**: storia/font-classify (MIT) proposes Google Fonts, plus a curated list of common poster
  fonts. Each candidate is rendered with the original words and compared to the real letter pixels;
  the best match (family, weight, size, spacing) wins. Matches under 60% are flagged as custom lettering.

Everything runs on CPU, so it uses none of the Space's daily GPU quota.

## Deploy free on Hugging Face (ZeroGPU Space, Gradio SDK)

Free accounts can host up to 2 ZeroGPU Spaces once the account is over 30 days old with a verified
email. (Docker and plain CPU Spaces now need a paid plan.)

1. Create a Space: SDK **Gradio**, hardware **ZeroGPU**. Visibility: private is fine.
2. Upload these files: `README.md`, `app.py`, `pipeline.py`, `requirements.txt`.
3. Space settings → **Variables and secrets** → add secret `POSTER_TOOLS_KEY` (any long random string).
4. In Knotfy's Vercel project set:
   - `POSTER_TOOLS_URL` = `https://<your-username>-<space-name>.hf.space`
   - `POSTER_TOOLS_KEY` = the same string as step 3
   - `HF_TOKEN` = a Hugging Face read token (only needed if the Space is private)

The first start downloads the models and about 600 font files (a few minutes). Free Spaces sleep
when idle and wake on the next upload.

## Self-host instead (any server or your own Mac)

```
pip install -r requirements-server.txt
POSTER_TOOLS_KEY=dev uvicorn server:app --port 7860
```

Then set `POSTER_TOOLS_KIND=rest` in Knotfy alongside `POSTER_TOOLS_URL` and `POSTER_TOOLS_KEY`.
A `Dockerfile` is included for Docker hosts.
