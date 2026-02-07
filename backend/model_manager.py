import logging
import os

import torch

logger = logging.getLogger(__name__)


class ModelManager:
    """Singleton that loads SPAR3D and background remover at startup."""

    _instance = None
    _model = None
    _device = None
    _bg_remover = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
            cls._instance._load()
        return cls._instance

    def _load(self):
        if torch.cuda.is_available():
            self._device = "cuda:0"
        elif torch.backends.mps.is_available():
            os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
            self._device = "mps"
        else:
            self._device = "cpu"
        logger.info(f"Using device: {self._device}")

        # Load SPAR3D model from HuggingFace Hub
        from spar3d.system import SPAR3D

        self._model = SPAR3D.from_pretrained(
            "stabilityai/stable-point-aware-3d",
            config_name="config.yaml",
            weight_name="model.safetensors",
        )
        self._model.eval()
        self._model.to(self._device)
        logger.info("SPAR3D model loaded")

        # Initialize background remover (transparent-background / InSPyReNet)
        from transparent_background import Remover

        self._bg_remover = Remover(device=self._device)
        logger.info("Background remover initialized")

    @property
    def model(self):
        return self._model

    @property
    def device(self):
        return self._device

    @property
    def bg_remover(self):
        return self._bg_remover
