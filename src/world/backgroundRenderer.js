(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Menggambar latar belakang ke Canvas secara proporsional (tanpa distorsi),
     * menyelaraskan ketinggian lantai visual background terhadap posisi ground,
     * serta mendukung pergeseran parallax halus mengikuti kamera pada map lebar.
     */
    class BackgroundRenderer {
        constructor({
            assetLoader,
            defaultKey,
            backgroundScale = 1.2,
            backgroundMeta = {},
            groundY = 610
        }) {
            this.assetLoader = assetLoader;
            this.activeKey = defaultKey;
            this.backgroundScale = Math.max(1, backgroundScale);
            this.backgroundMeta = backgroundMeta;
            this.groundY = groundY;
        }

        setBackground(key) {
            this.activeKey = key;
        }

        /**
         * @param {CanvasRenderingContext2D} ctx
         * @param {WebForest.Camera} camera
         */
        render(ctx, camera) {
            const targetWidth = camera.viewportWidth;
            const targetHeight = camera.viewportHeight;
            const image = this.assetLoader.getImage(this.activeKey);

            if (!image || image.naturalWidth === 0 || image.naturalHeight === 0) {
                this._renderFallback(ctx, targetWidth, targetHeight);
                return;
            }

            const imgRatio = image.naturalWidth / image.naturalHeight;
            const targetRatio = targetWidth / targetHeight;

            // Ukuran dasar (mode cover) menjaga rasio asli gambar agar tidak terdistorsi
            let baseWidth;
            let baseHeight;
            if (imgRatio >= targetRatio) {
                baseHeight = targetHeight;
                baseWidth = targetHeight * imgRatio;
            } else {
                baseWidth = targetWidth;
                baseHeight = targetWidth / imgRatio;
            }

            // Skala proporsional untuk memberi ruang gerak horizontal pada map > layar
            const maxCamX = camera.getMaxX();
            const scale = maxCamX > 0 ? this.backgroundScale : 1;
            const drawWidth = baseWidth * scale;
            const drawHeight = baseHeight * scale;

            // Posisi horizontal: mengikuti progres kamera dari sisi kiri hingga kanan gambar
            let offsetX = (targetWidth - drawWidth) / 2;
            const panSlackX = drawWidth - targetWidth;
            if (maxCamX > 0 && panSlackX > 0) {
                const progress = camera.x / maxCamX;
                offsetX = -progress * panSlackX;
            }

            // Posisi vertikal: sejajarkan lantai gambar (floorRatio) ke groundY
            const meta = this.backgroundMeta[this.activeKey] || {};
            const floorRatio = typeof meta.floorRatio === "number" ? meta.floorRatio : 0.845;
            const desiredOffsetY = this.groundY - floorRatio * drawHeight;
            const minOffsetY = targetHeight - drawHeight;
            const offsetY = Math.min(0, Math.max(minOffsetY, desiredOffsetY));

            ctx.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
        }

        _renderFallback(ctx, width, height) {
            const gradient = ctx.createLinearGradient(0, 0, 0, height);
            gradient.addColorStop(0, "#0f172a");
            gradient.addColorStop(1, "#1e293b");
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);
        }
    }

    WebForest.BackgroundRenderer = BackgroundRenderer;
})(window);
