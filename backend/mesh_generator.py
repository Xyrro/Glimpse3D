import io
import logging

import numpy as np
import PIL.Image
import torch
import trimesh

from tsr.utils import remove_background, resize_foreground

from backend.model_manager import ModelManager

logger = logging.getLogger(__name__)


def preprocess_image(image_bytes: bytes) -> PIL.Image.Image:
    """
    Preprocess a raw camera image for TripoSR inference.

    Steps:
    1. Open and convert to RGB
    2. Remove background with rembg -> RGBA
    3. Resize/pad foreground (ratio=0.85)
    4. Composite onto neutral gray (0.5) background
    """
    mgr = ModelManager.get_instance()

    image = PIL.Image.open(io.BytesIO(image_bytes))
    image = image.convert("RGB")

    # Background removal
    image = remove_background(image, rembg_session=mgr.rembg_session)

    # Resize foreground with padding
    image = resize_foreground(image, ratio=0.85)

    # Composite onto gray background (what TripoSR was trained on)
    image = np.array(image).astype(np.float32) / 255.0
    image = image[:, :, :3] * image[:, :, 3:4] + (1 - image[:, :, 3:4]) * 0.5
    image = PIL.Image.fromarray((image * 255).astype(np.uint8))

    return image


def generate_mesh(image: PIL.Image.Image, mc_resolution: int = 256) -> bytes:
    """
    Run TripoSR inference on a preprocessed image.
    Returns GLB bytes.
    """
    mgr = ModelManager.get_instance()

    with torch.no_grad():
        scene_codes = mgr.model([image], device=mgr.device)

    meshes = mgr.model.extract_mesh(
        scene_codes,
        has_vertex_color=True,
        resolution=mc_resolution,
    )
    mesh: trimesh.Trimesh = meshes[0]

    glb_bytes = mesh.export(file_type="glb")
    return glb_bytes


def image_to_mesh(image_bytes: bytes, mc_resolution: int = 256) -> bytes:
    """End-to-end pipeline: raw camera image bytes -> GLB mesh bytes."""
    preprocessed = preprocess_image(image_bytes)
    glb_bytes = generate_mesh(preprocessed, mc_resolution)
    return glb_bytes
