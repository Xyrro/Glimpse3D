import io
import logging

import numpy as np
import PIL.Image
import torch
import torchvision.transforms.functional as torchvision_F

from backend.model_manager import ModelManager

logger = logging.getLogger(__name__)


def _remove_background(image: PIL.Image.Image, bg_remover) -> PIL.Image.Image:
    """Remove background using transparent-background's Remover."""
    do_remove = True
    if image.mode == "RGBA" and image.getextrema()[3][0] < 255:
        do_remove = False
    if do_remove:
        image = bg_remover.process(image.convert("RGB"))
    return image


def _foreground_crop(image_rgba: PIL.Image.Image, crop_ratio=1.3) -> PIL.Image.Image:
    """Crop to foreground bounding box with padding."""
    mask_np = np.array(image_rgba)[:, :, -1]
    mask_np = (mask_np >= 1).astype(np.float32)

    # Get bounding box from mask
    nz_x = np.flatnonzero(mask_np.sum(axis=0))
    nz_y = np.flatnonzero(mask_np.sum(axis=1))
    if len(nz_x) == 0 or len(nz_y) == 0:
        return image_rgba
    x1, x2 = nz_x[0], nz_x[-1]
    y1, y2 = nz_y[0], nz_y[-1]

    h, w = y2 - y1, x2 - x1
    yc, xc = (y1 + y2) / 2, (x1 + x2) / 2
    scale = max(h, w) * crop_ratio

    image = torchvision_F.crop(
        image_rgba,
        top=int(yc - scale / 2),
        left=int(xc - scale / 2),
        height=int(scale),
        width=int(scale),
    )
    return image


def preprocess_image(image_bytes: bytes) -> PIL.Image.Image:
    """
    Preprocess a raw camera image for SPAR3D inference.

    Steps:
    1. Open and convert to RGBA
    2. Remove background with transparent-background
    3. Crop/pad to foreground with ratio 1.3
    """
    mgr = ModelManager.get_instance()

    image = PIL.Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    image = _remove_background(image, mgr.bg_remover)
    image = _foreground_crop(image, crop_ratio=1.3)

    return image


def generate_mesh(image: PIL.Image.Image, texture_resolution: int = 1024) -> bytes:
    """
    Run SPAR3D inference on a preprocessed image.
    Returns GLB bytes with UV-mapped PBR textures.
    """
    mgr = ModelManager.get_instance()

    with torch.no_grad():
        mesh, _ = mgr.model.run_image(
            image,
            bake_resolution=texture_resolution,
            remesh="none",
        )

    glb_bytes = mesh.export(file_type="glb", include_normals=True)
    return glb_bytes


def image_to_mesh(image_bytes: bytes, texture_resolution: int = 1024) -> bytes:
    """End-to-end pipeline: raw camera image bytes -> GLB mesh bytes."""
    preprocessed = preprocess_image(image_bytes)
    glb_bytes = generate_mesh(preprocessed, texture_resolution)
    return glb_bytes
