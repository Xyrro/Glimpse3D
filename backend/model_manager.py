import logging

import torch

logger = logging.getLogger(__name__)


class ModelManager:
    """Singleton that loads TripoSR and rembg models once at startup."""

    _instance = None
    _model = None
    _device = None
    _rembg_session = None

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
            self._device = "mps"
        else:
            self._device = "cpu"
        logger.info(f"Using device: {self._device}")

        # Load TripoSR model from HuggingFace Hub
        from tsr.system import TSR

        self._model = TSR.from_pretrained(
            "stabilityai/TripoSR",
            config_name="config.yaml",
            weight_name="model.ckpt",
        )
        self._model.renderer.set_chunk_size(8192)
        self._model.to(self._device)
        logger.info("TripoSR model loaded")

        # Pre-initialize rembg session (loads U2Net model)
        import rembg

        self._rembg_session = rembg.new_session()
        logger.info("rembg session initialized")

    @property
    def model(self):
        return self._model

    @property
    def device(self):
        return self._device

    @property
    def rembg_session(self):
        return self._rembg_session
