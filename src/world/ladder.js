(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Tangga panjat (Ladder) untuk naik/turun antara ground, flying platform,
     * dan pulau pintu masuk/keluar pada level Dungeon.
     */
    class Ladder {
        constructor({ x, topY, bottomY, width = 46, sprite, sheetKey, assetLoader }) {
            this.x = x;
            this.topY = topY;
            this.bottomY = bottomY;
            this.width = width;
            this.height = Math.max(24, bottomY - topY);
            this.sprite = sprite;
            this.sheetKey = sheetKey;
            this.assetLoader = assetLoader;
        }

        getCenterX() {
            return this.x + this.width / 2;
        }

        /**
         * Memeriksa apakah entitas berada cukup dekat secara horizontal dan vertikal
         * untuk mulai memanjat tangga ini.
         * @param {{x: number, y: number, width: number, height: number}} entity
         * @param {"up" | "down" | "any"} [direction]
         */
        canClimb(entity, direction = "any") {
            const entityCenterX = entity.x + entity.width / 2;
            const entityBottom = entity.y + entity.height;
            const horizontalMatch =
                Math.abs(entityCenterX - this.getCenterX()) <= this.width * 0.72;

            if (!horizontalMatch) {
                return false;
            }

            if (direction === "up") {
                return (
                    entityBottom >= this.topY + 4 &&
                    entity.y <= this.bottomY &&
                    entityBottom <= this.bottomY + 12
                );
            }

            if (direction === "down") {
                return (
                    entityBottom >= this.topY - 6 &&
                    entityBottom <= this.bottomY - 4
                );
            }

            return (
                entityBottom >= this.topY - 6 &&
                entity.y <= this.bottomY
            );
        }

        render(ctx, camera) {
            if (
                camera &&
                !camera.isVisible({
                    x: this.x,
                    y: this.topY - 4,
                    width: this.width,
                    height: this.height + 12
                })
            ) {
                return;
            }

            const image = this.assetLoader
                ? this.assetLoader.getImage(this.sheetKey)
                : null;
            const imgWidth = image ? image.naturalWidth || image.width : 0;

            if (!image || imgWidth === 0 || !this.sprite) {
                ctx.save();
                ctx.strokeStyle = "#93c5fd";
                ctx.lineWidth = 4;
                ctx.strokeRect(this.x + 6, this.topY, this.width - 12, this.height);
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
                this.topY - 2,
                this.width,
                this.height + 4
            );
        }
    }

    WebForest.Ladder = Ladder;
})(window);
