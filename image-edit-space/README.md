---
title: Knotfy Image Edit
emoji: 🖼️
colorFrom: green
colorTo: gray
sdk: gradio
sdk_version: 6.2.0
app_file: app.py
python_version: "3.12"
pinned: false
license: apache-2.0
short_description: Qwen-Image-Edit-2511 + 4-step Lightning, API for Knotfy
---
Knotfy's free image editor: Qwen-Image-Edit-2511 with the Lightning 4-step LoRA on ZeroGPU.

API: POST /gradio_api/call/edit  {"data": [image_b64, prompt, key, width, height, seed]}
then GET /gradio_api/call/edit/{event_id}  → PNG as base64.
Set the Space secret EDIT_KEY; calls without the right key are refused.
