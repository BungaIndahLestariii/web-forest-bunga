(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Pintu masuk (Entrance Portal) dan pintu keluar (Exit Door) berukuran besar.
     * Mendukung permukaan pijakan (walkable island) untuk portal Dungeon yang terangkat.
     */
    class Portal {
        constructor({
            type = "entrance",
            x,
            groundY,
            surfaceY = null,
            walkable = false,
            height = 230,
            src,
            sheetKey,
            assetLoader,
            label
        }) {
            this.type = type;
            this.x = x;
            this.height = height;
            this.src = src;
            this.sheetKey = sheetKey;
            this.assetLoader = assetLoader;
            this.walkable = Boolean(walkable);
            this.label = label || (type === "exit" ? "EXIT" : "MASUK");

            const aspectRatio = src.w / src.h;
            this.width = Math.round(height * aspectRatio);

            if (typeof surfaceY === "number" && typeof src.surfaceRatio === "number") {
                this.surfaceY = surfaceY;
                this.y = Math.round(surfaceY - height * src.surfaceRatio);
            } else {
                this.surfaceY = groundY;
                this.y = groundY - height + 4;
            }

            this.pulseTimer = 0;
        }

        getSurfaceBounds() {
            const padX = Math.round(this.width * 0.08);
            return {
                x: this.x + padX,
                y: this.surfaceY,
                width: this.width - padX * 2,
                height: 22
            };
        }

        resolveVerticalCollision(entity, prevBottomY) {
            if (!this.walkable) {
                return { grounded: false, groundY: null };
            }

            const bounds = this.getSurfaceBounds();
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

        getTriggerBounds() {
            const padX = this.width * 0.28;
            const padTop = this.height * 0.16;
            const bottom = this.walkable ? this.surfaceY : this.y + this.height;
            return {
                x: this.x + padX,
                y: this.y + padTop,
                width: this.width - padX * 2,
                height: Math.max(40, bottom - (this.y + padTop))
            };
        }

        intersects(entity) {
            const box = this.getTriggerBounds();
            return (
                entity.x < box.x + box.width &&
                entity.x + entity.width > box.x &&
                entity.y < box.y + box.height &&
                entity.y + entity.height > box.y
            );
        }

        update(deltaTime) {
            this.pulseTimer += deltaTime;
        }

        render(ctx, camera, { isLocked = false, lockText = "" } = {}) {
            if (
                camera &&
                !camera.isVisible({
                    x: this.x,
                    y: this.y - 40,
                    width: this.width,
                    height: this.height + 40
                })
            ) {
                return;
            }

            const image = this.assetLoader
                ? this.assetLoader.getImage(this.sheetKey)
                : null;
            const imgWidth = image ? image.naturalWidth || image.width : 0;

            if (image && imgWidth > 0) {
                ctx.save();
                const centerX = this.x + this.width / 2;
                const centerY = this.y + this.height * 0.45;
                const pulse = 0.85 + Math.sin(this.pulseTimer * 3.2) * 0.15;
                const auraRadius = this.width * 0.45 * pulse;
                const aura = ctx.createRadialGradient(
                    centerX,
                    centerY,
                    12,
                    centerX,
                    centerY,
                    auraRadius
                );
                if (this.type === "exit") {
                    aura.addColorStop(
                        0,
                        isLocked
                            ? "rgba(248, 113, 113, 0.24)"
                            : "rgba(251, 191, 36, 0.30)"
                    );
                    aura.addColorStop(1, "rgba(251, 191, 36, 0)");
                } else {
                    aura.addColorStop(0, "rgba(56, 189, 248, 0.28)");
                    aura.addColorStop(1, "rgba(56, 189, 248, 0)");
                }
                ctx.fillStyle = aura;
                ctx.beginPath();
                ctx.arc(centerX, centerY, auraRadius, 0, Math.PI * 2);
                ctx.fill();

                ctx.drawImage(
                    image,
                    this.src.x,
                    this.src.y,
                    this.src.w,
                    this.src.h,
                    this.x,
                    this.y,
                    this.width,
                    this.height
                );

                if (this.type === "exit") {
                    const floatY = this.y - 12 + Math.sin(this.pulseTimer * 3) * 4;
                    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    const text = isLocked
                        ? lockText || "PINTU TERKUNCI"
                        : "MASUK PINTU EXIT →";
                    const pad = 10;
                    const boxW = ctx.measureText(text).width + pad * 2;
                    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
                    ctx.strokeStyle = isLocked
                        ? "rgba(248, 113, 113, 0.8)"
                        : "rgba(251, 191, 36, 0.85)";
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.roundRect(centerX - boxW / 2, floatY - 12, boxW, 24, 12);
                    ctx.fill();
                    ctx.stroke();

                    ctx.fillStyle = isLocked ? "#fecaca" : "#fde68a";
                    ctx.fillText(text, centerX, floatY);
                }

                ctx.restore();
            }
        }
    }

    WebForest.Portal = Portal;
})(window);
