(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Sistem pemuatan aset gambar asinkron berbasis Promise.
     * Mendukung pembersihan background hitam luar (border flood-fill) untuk tileset RGB.
     */
    class AssetLoader {
        constructor() {
            this._images = new Map();
            this._loadedCount = 0;
            this._totalCount = 0;
        }

        async loadImages(imageManifest, onProgress, options = {}) {
            const entries = Object.entries(imageManifest || {});
            const keyOutSet = new Set(options.keyOutBlackBorderKeys || []);
            this._loadedCount = 0;
            this._totalCount = entries.length;

            const errors = [];

            const tasks = entries.map(([key, path]) =>
                this._loadSingleImage(key, path)
                    .then((img) => {
                        const processed = keyOutSet.has(key)
                            ? this._removeOuterBlackBackground(img)
                            : img;
                        this._images.set(key, processed);
                    })
                    .catch((error) => {
                        errors.push({ key, path, error });
                    })
                    .finally(() => {
                        this._loadedCount += 1;
                        if (typeof onProgress === "function") {
                            onProgress({
                                loaded: this._loadedCount,
                                total: this._totalCount,
                                ratio:
                                    this._totalCount > 0
                                        ? this._loadedCount / this._totalCount
                                        : 1
                            });
                        }
                    })
            );

            await Promise.all(tasks);
            return { loaded: this._images, errors };
        }

        _loadSingleImage(key, path) {
            return new Promise((resolve, reject) => {
                const image = new Image();
                image.onload = () => resolve(image);
                image.onerror = () =>
                    reject(new Error(`Gagal memuat aset "${key}" dari "${path}".`));
                image.src = encodeURI(path);
            });
        }

        /**
         * Menghapus area hitam solid di luar objek melalui flood-fill dari tepi gambar
         * sehingga garis tepi gelap di dalam sprite tetap utuh.
         * @param {HTMLImageElement} image
         * @returns {HTMLCanvasElement | HTMLImageElement}
         */
        _removeOuterBlackBackground(image) {
            try {
                const w = image.naturalWidth || image.width;
                const h = image.naturalHeight || image.height;
                if (!w || !h) {
                    return image;
                }

                const canvas = document.createElement("canvas");
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    return image;
                }

                ctx.drawImage(image, 0, 0);
                const imgData = ctx.getImageData(0, 0, w, h);
                const data = imgData.data;
                const total = w * h;
                const visited = new Uint8Array(total);
                const queue = new Int32Array(total);
                let head = 0;
                let tail = 0;

                const isNearBlack = (idx) => {
                    const p = idx * 4;
                    return data[p] < 28 && data[p + 1] < 28 && data[p + 2] < 28;
                };

                const push = (idx) => {
                    if (!visited[idx] && isNearBlack(idx)) {
                        visited[idx] = 1;
                        queue[tail] = idx;
                        tail += 1;
                    }
                };

                for (let x = 0; x < w; x += 1) {
                    push(x);
                    push((h - 1) * w + x);
                }
                for (let y = 0; y < h; y += 1) {
                    push(y * w);
                    push(y * w + (w - 1));
                }

                while (head < tail) {
                    const idx = queue[head];
                    head += 1;
                    data[idx * 4 + 3] = 0;

                    const x = idx % w;
                    const y = (idx - x) / w;
                    if (x > 0) push(idx - 1);
                    if (x < w - 1) push(idx + 1);
                    if (y > 0) push(idx - w);
                    if (y < h - 1) push(idx + w);
                }

                ctx.putImageData(imgData, 0, 0);
                return canvas;
            } catch (_err) {
                // Fallback aman jika berjalan lewat file:// yang membatasi getImageData
                return image;
            }
        }

        getImage(key) {
            return this._images.get(key) || null;
        }

        hasImage(key) {
            return this._images.has(key);
        }

        getProgress() {
            return {
                loaded: this._loadedCount,
                total: this._totalCount,
                ratio: this._totalCount > 0 ? this._loadedCount / this._totalCount : 1
            };
        }
    }

    WebForest.AssetLoader = AssetLoader;
})(window);
