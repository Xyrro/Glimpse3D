#!/usr/bin/env bash
set -e

# Clone TripoSR if needed
if [ ! -d "vendor/TripoSR" ]; then
    echo "Cloning TripoSR..."
    mkdir -p vendor
    git clone https://github.com/VAST-AI-Research/TripoSR.git vendor/TripoSR
fi

# Patch TripoSR to use PyMCubes (works without CUDA SDK)
cp patches/isosurface.py vendor/TripoSR/tsr/models/isosurface.py

export PYTHONPATH="$PWD/vendor/TripoSR:$PYTHONPATH"

echo ""
echo "  Open http://localhost:8000"
echo "  Press Ctrl+C to stop"
echo ""

uv run uvicorn backend.main:app --host 0.0.0.0 --port 8000 --workers 1 --log-level info
