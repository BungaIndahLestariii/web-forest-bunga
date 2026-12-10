(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Mengatur siklus pembaruan dan rendering berbasis requestAnimationFrame
     * dengan perhitungan deltaTime yang aman.
     */
    class GameLoop {
        constructor({ maxDeltaTime = 0.05, onUpdate, onRender }) {
            this.maxDeltaTime = maxDeltaTime;
            this.onUpdate = typeof onUpdate === "function" ? onUpdate : () => {};
            this.onRender = typeof onRender === "function" ? onRender : () => {};

            this._isRunning = false;
            this._rafId = null;
            this._lastTimestamp = 0;
            this._tick = this._tick.bind(this);
        }

        start() {
            if (this._isRunning) {
                return;
            }
            this._isRunning = true;
            this._lastTimestamp = global.performance.now();
            this._rafId = global.requestAnimationFrame(this._tick);
        }

        stop() {
            if (!this._isRunning) {
                return;
            }
            this._isRunning = false;
            if (this._rafId !== null) {
                global.cancelAnimationFrame(this._rafId);
                this._rafId = null;
            }
        }

        isRunning() {
            return this._isRunning;
        }

        _tick(timestamp) {
            if (!this._isRunning) {
                return;
            }

            const rawDelta = (timestamp - this._lastTimestamp) / 1000;
            this._lastTimestamp = timestamp;
            const deltaTime = Math.min(Math.max(rawDelta, 0), this.maxDeltaTime);

            this.onUpdate(deltaTime);
            this.onRender();

            this._rafId = global.requestAnimationFrame(this._tick);
        }
    }

    WebForest.GameLoop = GameLoop;
})(window);
