// leafAnimation.js - Leaf landing animation system
// Handles the two-phase leaf landing animation: appear at trunk base,
// hold for ~5 seconds, then float to the canopy and attach.

import * as THREE from 'three';

export class LeafAnimationSystem {
    constructor(camera, controls, modelLoader) {
        this.camera = camera;
        this.controls = controls;
        this.modelLoader = modelLoader;
        this.animations = [];
    }

    // Seeded random number generator (deterministic per seed)
    _hashSeed(seed) {
        let hash = 2166136261;
        const text = String(seed || '');
        for (let i = 0; i < text.length; i++) {
            hash ^= text.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return hash >>> 0;
    }

    _createSeededRandom(seed) {
        let state = this._hashSeed(seed) || 1;
        return () => {
            state = Math.imul(1664525, state) + 1013904223;
            return (state >>> 0) / 4294967296;
        };
    }

    // Two-phase landing: the leaf appears at the bottom centre of the tree
    // (trunk base) for ~5 seconds, then floats into the canopy and attaches at its
    // surface position.
    startLanding(sprite, targetPosition, leafSize) {
        const random = this._createSeededRandom(`${sprite.userData.leafKey}|fall`);

        // Phase 1 spawn point: bottom-centre of the tree — at the trunk base,
        // pushed toward the camera so the leaf floats directly in front of
        // the trunk from the viewer's perspective.
        const toCamera = this.camera.position.clone().sub(this.controls.target);
        toCamera.y = 0;
        toCamera.normalize();

        const front = new THREE.Vector3(0, -this.modelLoader.modelSize.y * 0.47, 0)
            .addScaledVector(toCamera, this.modelLoader.modelMaxDim * 0.3);
        front.x += (random() - 0.5) * this.modelLoader.modelSize.x * 0.05;
        front.z += (random() - 0.5) * this.modelLoader.modelSize.z * 0.05;

        sprite.position.copy(front);

        this.animations.push({
            sprite,
            phase: 'hold',
            holdT: 0,
            holdDuration: 4.5 + random() * 1,
            moveT: 0,
            moveDuration: 1.8 + random() * 0.8,
            from: front,
            to: targetPosition.clone(),
            baseOpacity: sprite.material.opacity,
            swayAmp: this.modelLoader.modelSize.x * 0.04 * (random() > 0.5 ? 1 : -1),
            swayFreq: 1.4 + random() * 1.2
        });
    }

    // Falling overrides any landing animation already running for this sprite.
    startFalling(sprite, fallDurationMs, fallDelayMs = 0, onComplete = null) {
        this.animations = this.animations.filter(anim => anim.sprite !== sprite);
        const random = this._createSeededRandom(`${sprite.userData.leafKey}|fall`);
        const windDirection = random() > 0.5 ? 1 : -1;
        const fallDuration = Math.max(0.1, Number(fallDurationMs) / 1000 || 4.2);
        this.animations.push({
            sprite,
            phase: 'delay',
            delayT: 0,
            delayDuration: Math.max(0, Number(fallDelayMs) / 1000 || 0),
            fallT: 0,
            fallDuration,
            from: sprite.position.clone(),
            drift: new THREE.Vector3(
                (0.3 + random() * 0.4) * this.modelLoader.modelMaxDim * windDirection,
                -(0.6 + random() * 0.3) * this.modelLoader.modelMaxDim,
                0
            ),
            totalRotation: (90 + random() * 60) * windDirection,
            baseOpacity: sprite.material.opacity,
            windFreq: 2 + random() * 1.5,
            onComplete
        });
    }

    // Update all active animations. Call this each frame with delta time.
    update(delta) {
        if (!this.animations.length) return;

        for (let i = this.animations.length - 1; i >= 0; i--) {
            const anim = this.animations[i];

            if (anim.phase === 'delay') {
                anim.delayT += delta;
                if (anim.delayT >= anim.delayDuration) {
                    anim.phase = 'fall';
                    anim.fallT = 0;
                }
                continue;
            }

            if (anim.phase === 'fall') {
                anim.fallT += delta / anim.fallDuration;
                const progress = Math.min(1, anim.fallT);
                const eased = progress * progress;
                anim.sprite.position.lerpVectors(anim.from, anim.from.clone().add(anim.drift), eased);
                anim.sprite.position.x += Math.sin(progress * Math.PI * anim.windFreq)
                    * this.modelLoader.modelMaxDim * 0.02 * (1 - eased);
                anim.sprite.material.rotation = anim.totalRotation * eased * (Math.PI / 180);
                anim.sprite.material.opacity = anim.baseOpacity * (progress > 0.7 ? (1 - progress) / 0.3 : 1);
                if (progress >= 1) {
                    this.animations.splice(i, 1);
                    anim.onComplete?.(anim.sprite);
                }
                continue;
            }

            if (anim.phase === 'hold') {
                // Fade in while hovering in front of the tree
                anim.holdT += delta;
                const fade = Math.min(1, anim.holdT / 0.4);
                anim.sprite.material.opacity = anim.baseOpacity * fade;

                // Gentle idle bob while waiting
                anim.sprite.position.y = anim.from.y + Math.sin(anim.holdT * 2.2) * this.modelLoader.modelSize.y * 0.01;

                if (anim.holdT >= anim.holdDuration) {
                    anim.phase = 'move';
                    anim.moveT = 0;
                }
                continue;
            }

            // Phase 2: blow toward the tree and attach (ease-out = decelerate
            // as it reaches the surface)
            anim.moveT += delta / anim.moveDuration;

            if (anim.moveT >= 1) {
                anim.sprite.position.copy(anim.to);
                anim.sprite.material.opacity = anim.baseOpacity;
                this.animations.splice(i, 1);
                continue;
            }

            const eased = 1 - Math.pow(1 - anim.moveT, 2.2);
            anim.sprite.position.lerpVectors(anim.from, anim.to, eased);
            anim.sprite.position.x += Math.sin(anim.moveT * Math.PI * anim.swayFreq) * anim.swayAmp * (1 - eased);
            anim.sprite.position.y += Math.sin(anim.moveT * Math.PI * anim.swayFreq * 0.7) * anim.swayAmp * 0.5 * (1 - eased);
        }
    }

    // Clear all active animations (e.g., when rebuilding leaves)
    cancel(sprite) {
        this.animations = this.animations.filter(anim => anim.sprite !== sprite);
    }

    clear() {
        this.animations = [];
    }
}
