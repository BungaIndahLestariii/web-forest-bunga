(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Sistem kamera 2D untuk map yang lebih panjang dari ukuran viewport.
     * Menjaga posisi kamera selalu berada di dalam batas dunia permainan.
     */
    class Camera {
        constructor({
            viewportWidth,
            viewportHeight,
            worldWidth,
            worldHeight,
            smoothSpeed = 8
        }) {
            this.viewportWidth = viewportWidth;
            this.viewportHeight = viewportHeight;
            this.worldWidth = worldWidth;
            this.worldHeight = worldHeight;
            this.smoothSpeed = smoothSpeed;

            this.x = 0;
            this.y = 0;
        }

        getMaxX() {
            return Math.max(0, this.worldWidth - this.viewportWidth);
        }

        getMaxY() {
            return Math.max(0, this.worldHeight - this.viewportHeight);
        }

        /**
         * Mengatur posisi kamera secara langsung dan membatasinya ke batas dunia.
         * @param {number} x
         * @param {number} y
         */
        setPosition(x, y = 0) {
            this.x = this._clamp(x, 0, this.getMaxX());
            this.y = this._clamp(y, 0, this.getMaxY());
        }

        /**
         * Menggeser posisi kamera relatif terhadap posisi saat ini.
         * @param {number} dx
         * @param {number} dy
         */
        moveBy(dx, dy = 0) {
            this.setPosition(this.x + dx, this.y + dy);
        }

        /**
         * Mengikuti target ({ x, y, width, height }) dengan interpolasi halus.
         * Disiapkan untuk player pada tahap selanjutnya.
         * @param {{x: number, y: number, width?: number, height?: number}} target
         * @param {number} deltaTime
         */
        follow(target, deltaTime = 0) {
            if (!target) {
                return;
            }

            const targetCenterX = target.x + (target.width || 0) / 2;
            const targetCenterY = target.y + (target.height || 0) / 2;

            const desiredX = this._clamp(
                targetCenterX - this.viewportWidth / 2,
                0,
                this.getMaxX()
            );
            const desiredY = this._clamp(
                targetCenterY - this.viewportHeight / 2,
                0,
                this.getMaxY()
            );

            if (deltaTime <= 0 || this.smoothSpeed <= 0) {
                this.x = desiredX;
                this.y = desiredY;
                return;
            }

            const alpha = 1 - Math.exp(-this.smoothSpeed * deltaTime);
            this.x = this._clamp(
                this.x + (desiredX - this.x) * alpha,
                0,
                this.getMaxX()
            );
            this.y = this._clamp(
                this.y + (desiredY - this.y) * alpha,
                0,
                this.getMaxY()
            );
        }

        setWorldBounds(worldWidth, worldHeight) {
            this.worldWidth = worldWidth;
            this.worldHeight = worldHeight;
            this.setPosition(this.x, this.y);
        }

        /**
         * Menerapkan translasi kamera ke konteks Canvas.
         * @param {CanvasRenderingContext2D} ctx
         */
        applyTransform(ctx) {
            ctx.save();
            ctx.translate(-Math.round(this.x), -Math.round(this.y));
        }

        /**
         * Mengembalikan transformasi Canvas ke kondisi sebelum applyTransform.
         * @param {CanvasRenderingContext2D} ctx
         */
        resetTransform(ctx) {
            ctx.restore();
        }

        worldToScreen(worldX, worldY) {
            return {
                x: worldX - this.x,
                y: worldY - this.y
            };
        }

        screenToWorld(screenX, screenY) {
            return {
                x: screenX + this.x,
                y: screenY + this.y
            };
        }

        isVisible(rect) {
            return (
                rect.x + rect.width >= this.x &&
                rect.x <= this.x + this.viewportWidth &&
                rect.y + rect.height >= this.y &&
                rect.y <= this.y + this.viewportHeight
            );
        }

        _clamp(value, min, max) {
            return Math.min(Math.max(value, min), max);
        }
    }

    WebForest.Camera = Camera;
})(window);
