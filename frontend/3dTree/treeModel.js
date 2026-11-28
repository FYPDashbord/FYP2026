// treeModel.js - 3D model loading and camera framing
// Handles the tree GLB, environment GLB, and camera positioning.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODEL_URL = '/assets/Tree/esg_tree.glb';
export const ENVIRONMENT_URL = '/assets/Tree/environment.glb';

export class TreeModelLoader {
    constructor() {
        this.model = null;
        this.environment = null;
        this._modelOffset = null;
        this._modelSize = null;
        this._modelMaxDim = null;
    }

    // Load the tree GLB and center it at origin.
    async loadTree() {
        const loader = new GLTFLoader();
        const gltf = await new Promise((resolve, reject) => {
            loader.load(MODEL_URL, resolve, undefined, reject);
        });

        this.model = gltf.scene;
        this._centerModel();
        return this.model;
    }

    // Environment (clouds, river, grass) exported from the same scene/origin
    // as the tree, so it receives the same recentering offset to stay aligned.
    async loadEnvironment() {
        const loader = new GLTFLoader();
        const gltf = await new Promise((resolve, reject) => {
            loader.load(ENVIRONMENT_URL, resolve, undefined, reject);
        });

        const env = gltf.scene;
        if (this._modelOffset) {
            env.position.copy(this._modelOffset);
        }
        env.traverse(child => {
            if (!child.isMesh) return;
            child.castShadow = !/cloud/i.test(child.name || '');
            child.receiveShadow = true;
        });
        this.environment = env;
        return env;
    }

    // Center the model at origin and store its bounding box data.
    _centerModel() {
        if (!this.model) return;

        const box = new THREE.Box3().setFromObject(this.model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;

        this.model.position.sub(center);
        this._modelOffset = this.model.position.clone();
        this._modelSize = size;
        this._modelMaxDim = maxDim;
    }

    // Vertical sky gradient used as the scene backdrop (the environment
    // model has no sky of its own).
    createSkyGradient() {
        const canvas = document.createElement('canvas');
        canvas.width = 2;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#5b8fc4');
        gradient.addColorStop(0.55, '#9cc0e4');
        gradient.addColorStop(1, '#dcebf7');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
    }

    // Position the camera so the tree fits in the viewport with margin.
    // Returns the camera position and controls target.
    frameCamera(camera, controls) {
        if (!this._modelSize) return;

        const distance = this._fitDistance(camera, this._modelSize);
        const camDir = new THREE.Vector3(0.1, 0, 1).normalize();
        camera.position.copy(camDir).multiplyScalar(distance);

        camera.near = this._modelMaxDim / 100;
        camera.far = this._modelMaxDim * 100;
        camera.updateProjectionMatrix();

        controls.target.set(0, 0, 0);
        controls.minDistance = this._modelMaxDim * 0.25;
        controls.maxDistance = this._modelMaxDim * 10;
        controls.update();
    }

    // Smallest camera distance where the model's bounding box fits both the
    // vertical and horizontal fields of view, plus a margin.
    _fitDistance(camera, size) {
        const halfHeight = size.y / 2;
        const halfWidth = Math.max(size.x, size.z) / 2;
        const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
        const aspect = camera.aspect || 1;

        const distForHeight = halfHeight / tanHalfFov;
        const distForWidth = halfWidth / (tanHalfFov * aspect);

        return Math.max(distForHeight, distForWidth) * 1.35;
    }

    // Extend camera range if the environment is larger than the tree.
    adjustCameraForEnvironment(camera, controls) {
        if (!this.environment) return;

        const size = new THREE.Box3().setFromObject(this.environment).getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        camera.far = Math.max(camera.far, maxDim * 100);
        camera.updateProjectionMatrix();
        controls.maxDistance = Math.max(controls.maxDistance, maxDim * 10);
    }

    get modelSize() {
        return this._modelSize;
    }

    get modelMaxDim() {
        return this._modelMaxDim;
    }

    dispose() {
        if (this.environment) {
            this.environment.traverse(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    const materials = Array.isArray(child.material) ? child.material : [child.material];
                    materials.forEach(m => m.dispose());
                }
            });
            this.environment = null;
        }
    }
}
