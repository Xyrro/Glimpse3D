#!/usr/bin/env bash
set -e

# Clone SPAR3D if needed
if [ ! -d "vendor/stable-point-aware-3d" ]; then
    echo "Cloning SPAR3D..."
    mkdir -p vendor
    git clone https://github.com/Stability-AI/stable-point-aware-3d.git vendor/stable-point-aware-3d
fi

# Ensure project deps (including torch) are installed first
uv sync --quiet

# Install SPAR3D's local packages (need torch at build time, so --no-build-isolation)
if ! uv run python -c "import texture_baker" 2>/dev/null; then
    echo "Installing SPAR3D texture baker and UV unwrapper..."
    uv pip install --no-build-isolation vendor/stable-point-aware-3d/texture_baker/
    uv pip install --no-build-isolation vendor/stable-point-aware-3d/uv_unwrapper/
fi

# Install CLIP and Alpha-CLIP dependencies required by SPAR3D
if ! uv run python -c "import clip" 2>/dev/null; then
    echo "Installing CLIP..."
    uv pip install git+https://github.com/openai/CLIP.git
fi

if ! uv run python -c "import alpha_clip" 2>/dev/null; then
    echo "Installing Alpha-CLIP..."
    uv pip install git+https://github.com/SunzeY/AlphaCLIP.git
fi

# Patch transparent-background's broken GUI import (flet incompatibility)
uv run python -c "
import transparent_background, pathlib
p = pathlib.Path(transparent_background.__file__)
src = p.read_text()
if 'from transparent_background.gui' in src and 'try:' not in src:
    p.write_text(src.replace(
        'from transparent_background.gui import gui',
        'try:\n    from transparent_background.gui import gui\nexcept ImportError:\n    pass'))
"

export PYTHONPATH="$PWD/vendor/stable-point-aware-3d:$PYTHONPATH"
export PYTHONUNBUFFERED=1

# Enable MPS fallback on macOS
if [[ "$(uname)" == "Darwin" ]]; then
    export PYTORCH_ENABLE_MPS_FALLBACK=1
    export PYTORCH_MPS_HIGH_WATERMARK_RATIO=0.0
fi

echo ""
echo "  Glimpse3D — Open http://localhost:8000"
echo "  Press Ctrl+C to stop"
echo ""

uv run uvicorn backend.main:app --host 0.0.0.0 --port 8000 --workers 1 --log-level info
