"""Knotfy image edit Space: Qwen-Image-Edit-2511 + Lightning (4 steps) on free ZeroGPU.
The planner (Knotfy's poster engine) writes a precise instruction; this only executes it."""
import base64, io, math, os, random, time
import gradio as gr
import spaces
import torch
from PIL import Image
from diffusers import FlowMatchEulerDiscreteScheduler, QwenImageEditPlusPipeline

KEY = os.environ.get("EDIT_KEY", "")
scheduler = FlowMatchEulerDiscreteScheduler.from_config({
    "base_image_seq_len": 256, "base_shift": math.log(3), "invert_sigmas": False, "max_image_seq_len": 8192,
    "max_shift": math.log(3), "num_train_timesteps": 1000, "shift": 1.0, "shift_terminal": None,
    "stochastic_sampling": False, "time_shift_type": "exponential", "use_beta_sigmas": False,
    "use_dynamic_shifting": True, "use_exponential_sigmas": False, "use_karras_sigmas": False,
})
pipe = QwenImageEditPlusPipeline.from_pretrained("Qwen/Qwen-Image-Edit-2511", scheduler=scheduler, torch_dtype=torch.bfloat16).to("cuda")
pipe.load_lora_weights("lightx2v/Qwen-Image-Edit-2511-Lightning", weight_name="Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors")
pipe.fuse_lora()

def _size(img, w, h):
    w, h = int(w or 0), int(h or 0)
    if not (w and h):  # keep the poster's aspect at about 1 megapixel
        r = img.width / img.height
        h = int(math.sqrt(1_048_576 / r)); w = int(h * r)
    return w // 16 * 16, h // 16 * 16

@spaces.GPU(duration=50, size="xlarge")
def _run(img, prompt, w, h, seed):
    g = torch.Generator(device="cuda").manual_seed(seed)
    return pipe(image=[img], prompt=prompt, negative_prompt=" ", width=w, height=h,
                num_inference_steps=4, true_cfg_scale=1.0, generator=g).images[0]

def edit(image_b64: str, prompt: str, key: str, width: float = 0, height: float = 0, seed: float = -1) -> str:
    if KEY and key != KEY:
        raise gr.Error("bad key")
    img = Image.open(io.BytesIO(base64.b64decode(image_b64.split(",")[-1]))).convert("RGB")
    w, h = _size(img, width, height)
    s = int(seed) if seed and seed >= 0 else random.randint(0, 2**31 - 1)
    t = time.time()
    out = _run(img, prompt, w, h, s)
    buf = io.BytesIO(); out.save(buf, "PNG")
    print(f"edit {w}x{h} seed={s} {time.time()-t:.1f}s")
    return base64.b64encode(buf.getvalue()).decode()

with gr.Blocks() as demo:
    gr.Markdown("Knotfy image edit (API only).")
    gr.api(edit, api_name="edit")

demo.queue(max_size=8).launch()
