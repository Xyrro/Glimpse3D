/**
 * Three.js 3D mesh viewer with OrbitControls.
 * Loads GLB meshes with PBR textures from SPAR3D.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export class MeshViewer {
    constructor(containerElement) {
        this.container = containerElement;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.currentMesh = null;
        this.loader = new GLTFLoader();

        this._init();
        this._animate();
    }

    _init() {
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0f0f1a);

        // Camera
        const aspect =
            this.container.clientWidth / this.container.clientHeight || 1;
        this.camera = new THREE.PerspectiveCamera(50, aspect, 0.01, 100);
        this.camera.position.set(0, 1.2, 2.5);

        // Renderer — PBR-ready with tone mapping for textured meshes
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: false,
        });
        this.renderer.setSize(
            this.container.clientWidth,
            this.container.clientHeight
        );
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.container.appendChild(this.renderer.domElement);

        // OrbitControls
        this.controls = new OrbitControls(
            this.camera,
            this.renderer.domElement
        );
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.target.set(0, 0, 0);
        this.controls.minDistance = 0.5;
        this.controls.maxDistance = 10;

        // Lighting for PBR materials
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(ambientLight);

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
        keyLight.position.set(5, 10, 7);
        this.scene.add(keyLight);

        const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
        fillLight.position.set(-5, 5, -5);
        this.scene.add(fillLight);

        const bottomLight = new THREE.DirectionalLight(0xffffff, 0.3);
        bottomLight.position.set(0, -3, 5);
        this.scene.add(bottomLight);

        // Grid
        const grid = new THREE.GridHelper(4, 20, 0x2a2a4a, 0x1a1a2e);
        this.scene.add(grid);

        // Resize handler
        this._resizeObserver = new ResizeObserver(() => this._onResize());
        this._resizeObserver.observe(this.container);
    }

    loadGLB(glbArrayBuffer) {
        return new Promise((resolve, reject) => {
            this.loader.parse(
                glbArrayBuffer,
                "",
                (gltf) => {
                    // Dispose previous mesh
                    if (this.currentMesh) {
                        this.scene.remove(this.currentMesh);
                        this.currentMesh.traverse((child) => {
                            if (child.geometry) child.geometry.dispose();
                            if (child.material) {
                                const materials = Array.isArray(child.material)
                                    ? child.material
                                    : [child.material];
                                materials.forEach((m) => {
                                    if (m.map) m.map.dispose();
                                    if (m.normalMap) m.normalMap.dispose();
                                    if (m.roughnessMap) m.roughnessMap.dispose();
                                    if (m.metalnessMap) m.metalnessMap.dispose();
                                    m.dispose();
                                });
                            }
                        });
                    }

                    const model = gltf.scene;

                    // Ensure double-sided rendering
                    model.traverse((child) => {
                        if (child.isMesh && child.material) {
                            child.material.side = THREE.DoubleSide;
                        }
                    });

                    // Auto-center and auto-scale
                    model.updateMatrixWorld(true);
                    const box = new THREE.Box3().setFromObject(model);
                    const center = box.getCenter(new THREE.Vector3());
                    const size = box.getSize(new THREE.Vector3());
                    const maxDim = Math.max(size.x, size.y, size.z);
                    const scale = 1.5 / maxDim;

                    const group = new THREE.Group();
                    group.add(model);
                    model.position.sub(center);
                    group.scale.setScalar(scale);
                    group.position.y = (size.y * scale) / 2;

                    this.scene.add(group);
                    this.currentMesh = group;

                    // Reset camera view
                    const targetY = (size.y * scale) / 2;
                    this.controls.target.set(0, targetY, 0);
                    this.camera.position.set(0, targetY + 0.5, 2.5);
                    this.controls.update();

                    resolve();
                },
                (error) => {
                    reject(error);
                }
            );
        });
    }

    _animate() {
        requestAnimationFrame(() => this._animate());
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    _onResize() {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (w === 0 || h === 0) return;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    }
}
