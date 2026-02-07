/**
 * Backend API client with abort support for in-flight requests.
 */
export class ApiClient {
    constructor(baseUrl = "") {
        this.baseUrl = baseUrl;
        this.abortController = null;
    }

    async generateMesh(imageBlob, resolution = 512) {
        // Cancel any in-flight request
        if (this.abortController) {
            this.abortController.abort();
        }
        this.abortController = new AbortController();

        const formData = new FormData();
        formData.append("image", imageBlob, "capture.jpg");

        const response = await fetch(
            `${this.baseUrl}/api/generate-mesh?resolution=${resolution}`,
            {
                method: "POST",
                body: formData,
                signal: this.abortController.signal,
            }
        );

        if (!response.ok) {
            let detail = "Mesh generation failed";
            try {
                const err = await response.json();
                detail = err.detail || detail;
            } catch {}
            throw new Error(detail);
        }

        const glbBuffer = await response.arrayBuffer();
        const generationTime = response.headers.get("X-Generation-Time");

        return { glbBuffer, generationTime };
    }

    async healthCheck() {
        const response = await fetch(`${this.baseUrl}/api/health`);
        return response.json();
    }
}
