import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from backend.mesh_generator import image_to_mesh
from backend.model_manager import ModelManager

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load model on startup, release on shutdown."""
    logger.info("Loading TripoSR model...")
    ModelManager.get_instance()
    logger.info("Model loaded and ready.")
    yield
    logger.info("Shutting down.")


app = FastAPI(title="Camera-to-Mesh API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/api/generate-mesh")
async def generate_mesh_endpoint(
    image: UploadFile = File(...),
    resolution: int = 256,
):
    """Accept a camera image, return a GLB mesh."""
    if resolution not in (128, 256, 512):
        raise HTTPException(400, "Resolution must be 128, 256, or 512")

    image_bytes = await image.read()
    if len(image_bytes) == 0:
        raise HTTPException(400, "Empty image uploaded")

    try:
        start = time.time()
        glb_bytes = image_to_mesh(image_bytes, mc_resolution=resolution)
        elapsed = time.time() - start
        logger.info(f"Mesh generated in {elapsed:.2f}s")

        return Response(
            content=glb_bytes,
            media_type="model/gltf-binary",
            headers={
                "Content-Disposition": "attachment; filename=mesh.glb",
                "X-Generation-Time": f"{elapsed:.2f}",
            },
        )
    except Exception as e:
        logger.exception("Mesh generation failed")
        raise HTTPException(500, f"Mesh generation failed: {str(e)}")


@app.get("/api/health")
async def health():
    """Health check endpoint."""
    mgr = ModelManager.get_instance()
    return {
        "status": "ok",
        "device": mgr.device,
        "model_loaded": mgr.model is not None,
    }


# Serve frontend static files (must be last - catch-all mount)
app.mount("/", StaticFiles(directory="frontend", html=True), name="frontend")
