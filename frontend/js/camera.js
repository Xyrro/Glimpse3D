/**
 * Camera capture module using getUserMedia.
 * Captures frames as square-cropped JPEG blobs.
 */
export class CameraManager {
    constructor(videoElement, canvasElement) {
        this.video = videoElement;
        this.canvas = canvasElement;
        this.ctx = canvasElement.getContext("2d");
        this.stream = null;
        this.ready = false;
    }

    async initialize() {
        const constraints = {
            video: {
                facingMode: "environment", // Prefer rear camera on mobile
                width: { ideal: 1024 },
                height: { ideal: 1024 },
            },
            audio: false,
        };

        try {
            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.video.srcObject = this.stream;
            await new Promise((resolve) => {
                this.video.onloadedmetadata = resolve;
            });
            this.ready = true;
            return true;
        } catch (err) {
            console.error("Camera access denied:", err);
            return false;
        }
    }

    captureFrame() {
        if (!this.ready) return Promise.reject(new Error("Camera not ready"));

        // Center-crop to square (TripoSR expects square input)
        const size = Math.min(this.video.videoWidth, this.video.videoHeight);
        this.canvas.width = size;
        this.canvas.height = size;

        const sx = (this.video.videoWidth - size) / 2;
        const sy = (this.video.videoHeight - size) / 2;
        this.ctx.drawImage(this.video, sx, sy, size, size, 0, 0, size, size);

        return new Promise((resolve) => {
            this.canvas.toBlob(resolve, "image/jpeg", 0.92);
        });
    }

    destroy() {
        if (this.stream) {
            this.stream.getTracks().forEach((t) => t.stop());
        }
    }
}
