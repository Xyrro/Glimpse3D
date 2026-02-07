# Glimpse3D

Generate interactive 3D meshes from your camera in real time. Point your webcam at an object, click capture, and get a fully textured 3D mesh you can orbit, zoom, and pan.

Powered by [SPAR3D](https://github.com/Stability-AI/stable-point-aware-3d) (Stability AI) for single-view 3D reconstruction with UV-mapped PBR textures.

## Quick Start

```bash
# Requires: uv, Python 3.10-3.12, PyTorch, HuggingFace login
huggingface-cli login
bash run.sh
```

Then open http://localhost:8000.

## Prerequisites

- **Python 3.10-3.12** (managed automatically by `uv`)
- **[uv](https://docs.astral.sh/uv/)** — fast Python package manager
- **HuggingFace account** — SPAR3D is a gated model, requires `huggingface-cli login`
- **PyTorch** — install before running:
  ```bash
  # macOS (MPS) — requires macOS 15.2+, 32GB+ RAM recommended
  uv pip install torch

  # Linux (CUDA 12.1)
  uv pip install torch --index-url https://download.pytorch.org/whl/cu121

  # CPU only
  uv pip install torch --index-url https://download.pytorch.org/whl/cpu
  ```

The first run downloads model weights from HuggingFace and builds the texture baker.

## How It Works

1. Browser captures a frame from your camera
2. Backend removes the background (InSPyReNet)
3. SPAR3D generates a 3D mesh with UV-mapped PBR textures
4. Textured GLB mesh is sent back and rendered with Three.js

## Features

- **Live camera** with rear-camera preference on mobile
- **Auto-capture** mode (every 5 seconds)
- **Interactive 3D viewer** — orbit, zoom, pan with mouse/touch
- **PBR textured meshes** — base color, roughness, metallic, normals
- **Texture resolution control** — Fast (512), Standard (1024), High (2048)
- **Resizable split view** — drag the divider between camera and viewer
- **Auto device detection** — uses CUDA, MPS (Apple Silicon), or CPU

## Project Structure

```
├── backend/
│   ├── main.py              # FastAPI app and endpoints
│   ├── model_manager.py     # SPAR3D model singleton
│   └── mesh_generator.py    # Image preprocessing and mesh generation
├── frontend/
│   ├── index.html           # Split-view layout
│   ├── css/styles.css       # Dark theme UI
│   └── js/
│       ├── app.js           # Main orchestrator
│       ├── camera.js        # Camera capture
│       ├── viewer.js        # Three.js PBR viewer
│       └── api.js           # Backend API client
├── pyproject.toml           # Dependencies (uv/pip)
└── run.sh                   # One-command setup and launch
```

## Acknowledgments

- [SPAR3D](https://github.com/Stability-AI/stable-point-aware-3d) by Stability AI
- [Three.js](https://threejs.org/) for WebGL rendering
- [transparent-background](https://github.com/plemeri/transparent-background) for background removal
