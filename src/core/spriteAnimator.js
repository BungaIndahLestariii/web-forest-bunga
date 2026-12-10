(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Sistem animasi sprite sheet berbasis frame list ({ x, y, w, h }).
     * Mendukung multi-state (misalnya idle, walk), pengaturan FPS, dan looping.
     */
    class SpriteAnimator {
        constructor({ animations = {}, assetLoader, initialState = null }) {
            this.animations = animations;
            this.assetLoader = assetLoader;

            const stateNames = Object.keys(animations);
            this.currentState =
                initialState && animations[initialState]
                    ? initialState
                    : stateNames[0] || null;
            this.frameIndex = 0;
            this.elapsed = 0;
        }

        /**
         * Mengganti state animasi aktif.
         * @param {string} stateName
         * @param {{reset?: boolean}} [options]
         */
        play(stateName, { reset = false } = {}) {
            if (!this.animations[stateName]) {
                return false;
            }
            if (this.currentState === stateName && !reset) {
                return true;
            }
            this.currentState = stateName;
            this.frameIndex = 0;
            this.elapsed = 0;
            return true;
        }

        /**
         * Memajukan timer animasi berdasarkan deltaTime (detik).
         * @param {number} deltaTime
         */
        update(deltaTime) {
            const anim = this.animations[this.currentState];
            if (!anim || !anim.frames || anim.frames.length <= 1) {
                return;
            }

            const fps = anim.fps > 0 ? anim.fps : 1;
            const frameDuration = 1 / fps;
            this.elapsed += deltaTime;

            while (this.elapsed >= frameDuration) {
                this.elapsed -= frameDuration;
                if (this.frameIndex + 1 < anim.frames.length) {
                    this.frameIndex += 1;
                } else if (anim.loop !== false) {
                    this.frameIndex = 0;
                } else {
                    this.frameIndex = anim.frames.length - 1;
                    break;
                }
            }
        }

        getCurrentState() {
            return this.currentState;
        }

        getFrameCount(stateName = this.currentState) {
            const anim = this.animations[stateName];
            return anim && anim.frames ? anim.frames.length : 0;
        }

        /**
         * Mengembalikan gambar dan kotak koordinat frame aktif untuk digambar ke Canvas.
         */
        getCurrentFrame() {
            const anim = this.animations[this.currentState];
            if (!anim || !anim.frames || anim.frames.length === 0) {
                return null;
            }

            const safeIndex = Math.min(this.frameIndex, anim.frames.length - 1);
            const frame = anim.frames[safeIndex];
            const image = this.assetLoader
                ? this.assetLoader.getImage(anim.assetKey)
                : null;

            return {
                state: this.currentState,
                frameIndex: safeIndex,
                frame,
                sourceFacing: anim.sourceFacing || "right",
                image
            };
        }
    }

    WebForest.SpriteAnimator = SpriteAnimator;
})(window);
