"""Real-ESRGAN inference wrapper: tiled, GPU-aware, 2x and 4x."""
from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image
from basicsr.archs.rrdbnet_arch import RRDBNet
from realesrgan import RealESRGANer


def load_model(model_name="RealESRGAN_x4plus", device=None):
    scale = 4 if "x4" in model_name else 2
    model = RRDBNet(num_in_ch=3, num_out_ch=3, num_feat=64,
                    num_block=23, num_grow_ch=32, scale=scale)
    weights = Path("models/model_weights") / f"{model_name}.pth"
    if not weights.exists():
        raise FileNotFoundError(
            f"Missing weights: {weights}. Download from the official Real-ESRGAN "
            "releases (X4Plus / X4Plus_anime_6B) and place them in models/model_weights/."
        )
    return RealESRGANer(
        scale=scale, model_path=str(weights), model=model,
        tile=0 if device == "cpu" else 400, tile_pad=40,
        pre_pad=0, half=(device != "cpu"),
    )


class EnhancementEngine:
    def __init__(self, model_name="RealESRGAN_x4plus", scale=4, tile_size=400, gpu_id=0):
        self.model_name = model_name
        self.device = "cuda" if torch.cuda.is_available() and gpu_id >= 0 else "cpu"
        self.upsampler = load_model(model_name, self.device)
        self.tile_size = tile_size

    def enhance(self, input_path, scale=4, output_dir="static/results"):
        image = cv2.imread(str(input_path), cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError(f"Cannot read image: {input_path}")
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        _, out = self.upsampler.enhance(image, outscale=scale)
        out = np.clip(out, 0, 255).astype(np.uint8)
        Path(output_dir).mkdir(parents=True, exist_ok=True)
        result = Path(output_dir) / f"{Path(input_path).stem}_x{scale}.png"
        Image.fromarray(out).save(result)
        return result
        
