"""Quality evaluation: honest no-reference metrics + reference PSNR/SSIM."""
import cv2
import numpy as np


def psnr(reference, degraded):
    """Reference-based PSNR. Only valid against a ground-truth HR image."""
    mse = np.mean((reference.astype(np.float64) - degraded.astype(np.float64)) ** 2)
    return float("inf") if mse == 0 else 10 * np.log10(255.0 ** 2 / mse)


def ssim(reference, degraded):
    """Windowed SSIM. Requires a ground-truth reference."""
    from skimage.metrics import structural_similarity
    return float(structural_similarity(reference, degraded, channel_axis=2, data_range=255))


def evaluate_no_reference(path):
    """Single-image metrics: sharpness, gradient energy, contrast, dimensions."""
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError(f"Cannot read image: {path}")
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    gx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
    return {
        "dimensions": [int(image.shape[1]), int(image.shape[0])],
        "sharpness_laplacian_variance": round(lap_var, 2),
        "gradient_energy": round(float(np.mean(np.hypot(gx, gy))), 2),
        "contrast_std": round(float(gray.std()), 2),
    }
    
