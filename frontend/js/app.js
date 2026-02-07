/**
 * Application orchestrator.
 * Connects camera, API client, and 3D viewer.
 */
import { ApiClient } from "./api.js";
import { CameraManager } from "./camera.js";
import { MeshViewer } from "./viewer.js";

class App {
    constructor() {
        this.camera = null;
        this.viewer = null;
        this.api = new ApiClient();
        this.autoCapture = false;
        this.autoCaptureInterval = null;
        this.isGenerating = false;
        this.AUTO_CAPTURE_DELAY_MS = 5000;
    }

    async init() {
        // Initialize camera
        this.camera = new CameraManager(
            document.getElementById("camera-video"),
            document.getElementById("capture-canvas")
        );

        const cameraOk = await this.camera.initialize();
        const cameraStatus = document.getElementById("camera-status");
        if (cameraOk) {
            cameraStatus.textContent = "Camera ready";
        } else {
            cameraStatus.textContent =
                "Camera access denied. Please allow camera access and reload.";
            this.setStatus("No camera", true);
            return;
        }

        // Initialize 3D viewer
        this.viewer = new MeshViewer(
            document.getElementById("viewer-container")
        );

        // Bind controls
        document
            .getElementById("capture-btn")
            .addEventListener("click", () => this.onCapture());

        document
            .getElementById("auto-capture-checkbox")
            .addEventListener("change", (e) =>
                this.toggleAutoCapture(e.target.checked)
            );

        // Setup divider drag
        this._initDivider();

        // Check backend health
        try {
            const health = await this.api.healthCheck();
            this.setStatus(`Ready (${health.device})`);
        } catch {
            this.setStatus("Backend unavailable", true);
        }
    }

    async onCapture() {
        if (this.isGenerating) return;

        this.isGenerating = true;
        const captureBtn = document.getElementById("capture-btn");
        captureBtn.disabled = true;
        this.showLoading(true);
        this.flashCapture();

        try {
            // Capture frame
            const blob = await this.camera.captureFrame();

            // Send to backend
            this.setStatus("Generating mesh...");
            const resolution = parseInt(
                document.getElementById("resolution-select").value
            );
            const { glbBuffer, generationTime } =
                await this.api.generateMesh(blob, resolution);

            // Load mesh in viewer
            await this.viewer.loadGLB(glbBuffer);
            this.hideEmptyState();
            this.setStatus(`Mesh ready (${generationTime}s)`);
        } catch (err) {
            if (err.name === "AbortError") return;
            console.error("Generation failed:", err);
            this.setStatus(`Error: ${err.message}`, true);
        } finally {
            this.isGenerating = false;
            captureBtn.disabled = false;
            this.showLoading(false);
        }
    }

    toggleAutoCapture(enabled) {
        this.autoCapture = enabled;
        document.body.classList.toggle("auto-active", enabled);

        if (enabled) {
            this.onCapture();
            this.autoCaptureInterval = setInterval(
                () => this.onCapture(),
                this.AUTO_CAPTURE_DELAY_MS
            );
        } else {
            clearInterval(this.autoCaptureInterval);
            this.autoCaptureInterval = null;
        }
    }

    flashCapture() {
        const flash = document.getElementById("capture-flash");
        flash.classList.remove("hidden");
        // Re-trigger animation by forcing reflow
        flash.offsetHeight;
        setTimeout(() => flash.classList.add("hidden"), 250);
    }

    showLoading(show) {
        document
            .getElementById("loading-overlay")
            .classList.toggle("hidden", !show);
    }

    hideEmptyState() {
        const el = document.getElementById("empty-state");
        if (el) el.style.display = "none";
    }

    setStatus(text, isError = false) {
        const el = document.getElementById("status-indicator");
        el.textContent = text;
        el.classList.toggle("error", isError);
        el.classList.toggle("success", !isError && text.includes("Ready"));
    }

    _initDivider() {
        const divider = document.getElementById("divider");
        const splitView = document.getElementById("split-view");
        const cameraPanel = document.getElementById("camera-panel");
        const viewerPanel = document.getElementById("viewer-panel");

        let isDragging = false;

        const onPointerDown = (e) => {
            isDragging = true;
            divider.classList.add("active");
            document.body.style.cursor = "col-resize";
            document.body.style.userSelect = "none";
            e.preventDefault();
        };

        const onPointerMove = (e) => {
            if (!isDragging) return;
            const rect = splitView.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / rect.width;
            const clamped = Math.max(0.2, Math.min(0.8, ratio));
            cameraPanel.style.flex = `${clamped}`;
            viewerPanel.style.flex = `${1 - clamped}`;
        };

        const onPointerUp = () => {
            if (!isDragging) return;
            isDragging = false;
            divider.classList.remove("active");
            document.body.style.cursor = "";
            document.body.style.userSelect = "";
        };

        divider.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("pointermove", onPointerMove);
        document.addEventListener("pointerup", onPointerUp);
    }
}

// Boot
document.addEventListener("DOMContentLoaded", () => {
    const app = new App();
    app.init();
});
