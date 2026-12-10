(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Flying platform (pijakan melayang) dari sprite sheet tiap tema level.
     * Berperan sebagai one-way platform: karakter dapat melompat menembus dari bawah
     * dan berdiri tepat di permukaan salju atas saat turun.
     */
    class Platform {
        constructor({ x, y, width, sprite, sheetKey, assetLoader }) {
            this.x = x;
            this.y = y; // Koordinat Y permukaan atas pijakan
            this.width = width;
            this.sprite = sprite;
            this.sheetKey = sheetKey;
            this.assetLoader = assetLoader;

            const ratio = sprite.h / sprite.w;
            this.drawHeight = Math.round(width * ratio);
            this.surfaceOffset = Math.round(
                this.drawHeight * (sprite.surfaceRatio || 0.35)
            );
            this.colliderPaddingX = Math.round(width * 0.07);
        }

        getColliderBounds() {
            return {
                x: this.x + this.colliderPaddingX,
                y: this.y,
                width: this.width - this.colliderPaddingX * 2,
                height: 20
            };
        }

        /**
         * Menyelesaikan tumbukan satu arah saat entitas jatuh ke atas permukaan platform.
         * @param {{x: number, y: number, width: number, height: number, velocityY?: number}} entity
         * @param {number} [prevBottomY]
         */
        resolveVerticalCollision(entity, prevBottomY) {
            const bounds = this.getColliderBounds();
            const entityLeft = entity.x;
            const entityRight = entity.x + entity.width;
            const entityBottom = entity.y + entity.height;
            const isMovingDownOrResting =
                entity.velocityY === undefined || entity.velocityY >= 0;

            const overlapsX =
                entityRight > bounds.x && entityLeft < bounds.x + bounds.width;
            const hitsTop =
                prevBottomY !== undefined
                    ? prevBottomY <= bounds.y + 8 && entityBottom >= bounds.y
                    : entityBottom >= bounds.y && entity.y < bounds.y + bounds.height;

            if (overlapsX && isMovingDownOrResting && hitsTop) {
                entity.y = bounds.y - entity.height;
                if (entity.velocityY !== undefined) {
                    entity.velocityY = 0;
                }
                return { grounded: true, groundY: bounds.y };
            }

            return { grounded: false, groundY: null };
        }

        /**
         * Menggambar sprite flying platform dengan menyelaraskan permukaan saljunya ke this.y.
         * @param {CanvasRenderingContext2D} ctx
         * @param {WebForest.Camera} camera
         */
        render(ctx, camera) {
            const drawY = this.y - this.surfaceOffset;
            if (
                camera &&
                !camera.isVisible({
                    x: this.x,
                    y: drawY,
                    width: this.width,
                    height: this.drawHeight
                })
            ) {
                return;
            }

            const image = this.assetLoader
                ? this.assetLoader.getImage(this.sheetKey)
                : null;

            const imgWidth = image ? image.naturalWidth || image.width : 0;
            if (!image || imgWidth === 0) {
                ctx.save();
                ctx.fillStyle = "#60a5fa";
                ctx.fillRect(this.x, this.y, this.width, 16);
                ctx.restore();
                return;
            }

            ctx.drawImage(
                image,
                this.sprite.x,
                this.sprite.y,
                this.sprite.w,
                this.sprite.h,
                this.x,
                drawY,
                this.width,
                this.drawHeight
            );
        }
    }

    WebForest.Platform = Platform;
})(window);
