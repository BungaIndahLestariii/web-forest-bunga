(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Mengelola elemen HTML5 Canvas dengan koordinat logis tetap (1280x720 / 16:9)
     * dan dukungan HiDPI (devicePixelRatio) agar tampilan tetap tajam.
     */
    class CanvasManager {
        constructor(canvasConfig) {
            this.config = canvasConfig;
            this.canvas = document.getElementById(canvasConfig.elementId);
            if (!this.canvas) {
                throw new Error(
                    `Elemen canvas dengan id "${canvasConfig.elementId}" tidak ditemukan.`
                );
            }

            this.ctx = this.canvas.getContext("2d");
            if (!this.ctx) {
                throw new Error("Konteks 2D HTML5 Canvas tidak tersedia di browser ini.");
            }

            this.logicalWidth = canvasConfig.logicalWidth;
            this.logicalHeight = canvasConfig.logicalHeight;
            this.dpr = 1;

            this._handleResize = this.resize.bind(this);
            this.resize();
            global.addEventListener("resize", this._handleResize);
        }

        /**
         * Menyesuaikan buffer internal canvas terhadap devicePixelRatio
         * dengan mempertahankan skala koordinat logis 16:9.
         */
        resize() {
            const dpr = Math.min(global.devicePixelRatio || 1, 2);
            this.dpr = dpr;

            this.canvas.width = Math.round(this.logicalWidth * dpr);
            this.canvas.height = Math.round(this.logicalHeight * dpr);

            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.ctx.imageSmoothingEnabled = true;
            this.ctx.imageSmoothingQuality = "high";
        }

        /**
         * Membersihkan seluruh area permainan sebelum frame baru digambar.
         */
        clear() {
            this.ctx.fillStyle = this.config.backgroundColor;
            this.ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
        }

        getContext() {
            return this.ctx;
        }

        getLogicalSize() {
            return {
                width: this.logicalWidth,
                height: this.logicalHeight
            };
        }

        destroy() {
            global.removeEventListener("resize", this._handleResize);
        }
    }

    WebForest.CanvasManager = CanvasManager;
})(window);
