(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Sistem ground (permukaan tanah) sebagai tempat karakter berdiri.
     * Posisi Y diselaraskan dengan permukaan salju/batu pada gambar background.
     */
    class Ground {
        constructor({ x = 0, y = 610, width = 2560, height = 110 }) {
            this.segments = [{ x, y, width, height }];
        }

        getSegments() {
            return this.segments;
        }

        /**
         * Mengembalikan koordinat Y permukaan atas ground pada posisi X tertentu.
         * @param {number} x
         * @returns {number | null}
         */
        getTopY(x) {
            for (const seg of this.segments) {
                if (x >= seg.x && x <= seg.x + seg.width) {
                    return seg.y;
                }
            }
            return null;
        }

        /**
         * Memeriksa dan menyelesaikan tumbukan vertikal entitas terhadap ground.
         * @param {{x: number, y: number, width: number, height: number, velocityY?: number}} entity
         * @param {number} [prevBottomY]
         */
        resolveVerticalCollision(entity, prevBottomY) {
            const entityBottom = entity.y + entity.height;
            const entityLeft = entity.x;
            const entityRight = entity.x + entity.width;
            const isMovingDownOrResting =
                entity.velocityY === undefined || entity.velocityY >= 0;

            for (const seg of this.segments) {
                const overlapsX =
                    entityRight > seg.x && entityLeft < seg.x + seg.width;
                const hitsSurface =
                    prevBottomY !== undefined
                        ? prevBottomY <= seg.y + 4 && entityBottom >= seg.y
                        : entityBottom >= seg.y && entity.y < seg.y + seg.height;

                if (overlapsX && isMovingDownOrResting && hitsSurface) {
                    entity.y = seg.y - entity.height;
                    if (entity.velocityY !== undefined) {
                        entity.velocityY = 0;
                    }
                    return { grounded: true, groundY: seg.y };
                }
            }

            return { grounded: false, groundY: null };
        }

        /**
         * Menggambar permukaan ground dalam koordinat dunia agar selaras secara visual
         * dengan lapisan salju/batu pada background dan mengikuti pergerakan kamera.
         * @param {CanvasRenderingContext2D} ctx
         * @param {WebForest.Camera} camera
         */
        render(ctx, camera) {
            for (const seg of this.segments) {
                if (camera && !camera.isVisible(seg)) {
                    continue;
                }

                const visibleStart = camera
                    ? Math.max(seg.x, Math.floor(camera.x))
                    : seg.x;
                const visibleEnd = camera
                    ? Math.min(seg.x + seg.width, Math.ceil(camera.x + camera.viewportWidth))
                    : seg.x + seg.width;
                const visibleWidth = visibleEnd - visibleStart;

                if (visibleWidth <= 0) {
                    continue;
                }

                ctx.save();

                // Lapisan tipis bayangan bawah tanah agar menyatu dengan tepi salju background
                const crustGradient = ctx.createLinearGradient(0, seg.y, 0, seg.y + 16);
                crustGradient.addColorStop(0, "rgba(219, 234, 254, 0.28)");
                crustGradient.addColorStop(0.45, "rgba(147, 197, 253, 0.14)");
                crustGradient.addColorStop(1, "rgba(15, 23, 42, 0)");
                ctx.fillStyle = crustGradient;
                ctx.fillRect(visibleStart, seg.y, visibleWidth, 16);

                // Garis tepi permukaan pijakan (ground surface) yang halus dan selaras
                ctx.strokeStyle = "rgba(224, 242, 254, 0.65)";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(visibleStart, seg.y);
                ctx.lineTo(visibleEnd, seg.y);
                ctx.stroke();

                // Penanda tekstur salju halus di koordinat dunia agar pergeseran kamera terbaca jelas
                const step = 160;
                const firstTick = Math.ceil(visibleStart / step) * step;
                ctx.fillStyle = "rgba(224, 242, 254, 0.35)";
                for (let wx = firstTick; wx < visibleEnd; wx += step) {
                    ctx.fillRect(wx, seg.y + 3, 18, 2);
                }

                ctx.restore();
            }
        }
    }

    WebForest.Ground = Ground;
})(window);
