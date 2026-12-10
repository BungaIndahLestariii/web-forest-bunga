(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Mengelola dunia permainan untuk level aktif: dimensi map, batas dunia,
     * ground, flying platform, tangga panjat, pintu masuk/keluar, koin, enemy, dan proyektil.
     */
    class World {
        constructor({ config, assetLoader }) {
            this.config = config;
            this.assetLoader = assetLoader;
            this.width = config.world.width;
            this.height = config.world.height;

            this.bounds = Object.freeze({
                left: 0,
                right: this.width,
                top: 0,
                bottom: this.height
            });

            this.ground = new WebForest.Ground({
                x: 0,
                y: config.world.groundY,
                width: this.width,
                height: config.world.groundHeight
            });

            this.camera = new WebForest.Camera({
                viewportWidth: config.canvas.logicalWidth,
                viewportHeight: config.canvas.logicalHeight,
                worldWidth: this.width,
                worldHeight: this.height,
                smoothSpeed: config.camera.smoothSpeed
            });

            const firstLevel = config.levels[config.scene.activeLevelIndex || 0];
            this.backgroundRenderer = new WebForest.BackgroundRenderer({
                assetLoader,
                defaultKey: firstLevel.backgroundKey,
                backgroundScale: config.world.backgroundScale,
                backgroundMeta: config.assets.backgroundMeta,
                groundY: config.world.groundY
            });

            this.platforms = [];
            this.ladders = [];
            this.entrancePortal = null;
            this.exitPortal = null;
            this.coinManager = new WebForest.CoinManager();
            this.enemyManager = new WebForest.EnemyManager({
                enemyTypes: config.enemies,
                assetLoader: this.assetLoader
            });
            this.projectileManager = new WebForest.ProjectileManager();
            this.currentLevel = null;

            this.loadLevel(firstLevel);
        }

        loadLevel(levelConfig) {
            this.currentLevel = levelConfig;
            this.backgroundRenderer.setBackground(levelConfig.backgroundKey);

            this.platforms = (levelConfig.platforms || []).map(
                (plat) =>
                    new WebForest.Platform({
                        x: plat.x,
                        y: plat.y,
                        width: plat.width,
                        sprite: plat.sprite,
                        sheetKey: levelConfig.sheetKey,
                        assetLoader: this.assetLoader
                    })
            );

            this.ladders = (levelConfig.ladders || []).map(
                (lad) =>
                    new WebForest.Ladder({
                        x: lad.x,
                        topY: lad.topY,
                        bottomY: lad.bottomY,
                        width: lad.width,
                        sprite: lad.sprite,
                        sheetKey: levelConfig.sheetKey,
                        assetLoader: this.assetLoader
                    })
            );

            this.entrancePortal = new WebForest.Portal({
                type: "entrance",
                x: levelConfig.entrance.x,
                groundY: this.config.world.groundY,
                surfaceY: levelConfig.entrance.surfaceY ?? null,
                walkable: Boolean(levelConfig.entrance.walkable),
                height: levelConfig.entrance.height,
                src: levelConfig.entrance.src,
                sheetKey: levelConfig.sheetKey,
                assetLoader: this.assetLoader
            });

            this.exitPortal = new WebForest.Portal({
                type: "exit",
                x: levelConfig.exit.x,
                groundY: this.config.world.groundY,
                surfaceY: levelConfig.exit.surfaceY ?? null,
                walkable: Boolean(levelConfig.exit.walkable),
                height: levelConfig.exit.height,
                src: levelConfig.exit.src,
                sheetKey: levelConfig.sheetKey,
                assetLoader: this.assetLoader
            });

            this.coinManager.populateForLevel({
                groundCoins: levelConfig.groundCoins || [],
                groundY: this.config.world.groundY,
                platforms: this.platforms
            });

            this.enemyManager.populateForLevel({
                enemySpecs: levelConfig.enemies || [],
                groundY: this.config.world.groundY,
                platforms: this.platforms
            });

            this.projectileManager.clear();
            this.camera.setPosition(0, 0);
        }

        getBounds() {
            return this.bounds;
        }

        findClimbableLadder(entity, direction = "any") {
            for (const ladder of this.ladders) {
                if (ladder.canClimb(entity, direction)) {
                    return ladder;
                }
            }
            return null;
        }

        resolveSurfaceCollision(entity, prevBottomY) {
            const groundHit = this.ground.resolveVerticalCollision(
                entity,
                prevBottomY
            );
            if (groundHit.grounded) {
                return groundHit;
            }

            if (this.entrancePortal) {
                const entranceHit = this.entrancePortal.resolveVerticalCollision(
                    entity,
                    prevBottomY
                );
                if (entranceHit.grounded) {
                    return entranceHit;
                }
            }

            if (this.exitPortal) {
                const exitHit = this.exitPortal.resolveVerticalCollision(
                    entity,
                    prevBottomY
                );
                if (exitHit.grounded) {
                    return exitHit;
                }
            }

            for (const platform of this.platforms) {
                const hit = platform.resolveVerticalCollision(entity, prevBottomY);
                if (hit.grounded) {
                    return hit;
                }
            }

            return { grounded: false, groundY: null };
        }

        clampEntityToBounds(entity) {
            const maxX = Math.max(this.bounds.left, this.bounds.right - entity.width);
            const maxY = Math.max(this.bounds.top, this.bounds.bottom - entity.height);

            entity.x = Math.min(Math.max(entity.x, this.bounds.left), maxX);
            entity.y = Math.min(Math.max(entity.y, this.bounds.top), maxY);
            return entity;
        }

        isWithinBounds(entity) {
            return (
                entity.x >= this.bounds.left &&
                entity.x + entity.width <= this.bounds.right &&
                entity.y >= this.bounds.top &&
                entity.y + entity.height <= this.bounds.bottom
            );
        }

        getObjectiveStatus() {
            const obj = (this.currentLevel && this.currentLevel.objective) || {};
            const totalEnemies = this.enemyManager.getTotalCount();
            const kills = this.enemyManager.getDefeatedCount();
            const minKills = Math.min(obj.minKills || 0, totalEnemies);

            const totalCoins = this.coinManager.getTotalCount();
            const coins = this.coinManager.getCollectedCount();
            const minCoins = Math.min(obj.minCoins || 0, totalCoins);

            const killsMet = kills >= minKills;
            const coinsMet = coins >= minCoins;

            return {
                kills,
                minKills,
                totalEnemies,
                coins,
                minCoins,
                totalCoins,
                killsMet,
                coinsMet,
                isMet: killsMet && coinsMet
            };
        }

        checkExitReached(player) {
            return Boolean(this.exitPortal && this.exitPortal.intersects(player));
        }

        update(deltaTime, player, soundManager) {
            if (this.entrancePortal) {
                this.entrancePortal.update(deltaTime);
            }
            if (this.exitPortal) {
                this.exitPortal.update(deltaTime);
            }
            this.coinManager.update(deltaTime, player, soundManager);
            this.enemyManager.update(deltaTime, this);
            this.projectileManager.update(
                deltaTime,
                this,
                this.enemyManager,
                soundManager
            );

            if (player && !player.isDead) {
                for (const enemy of this.enemyManager.enemies) {
                    if (enemy.intersects(player)) {
                        player.applyEnemyContact(enemy);
                        break;
                    }
                }
            }
        }

        render(ctx, entities = []) {
            this.backgroundRenderer.render(ctx, this.camera);

            this.camera.applyTransform(ctx);
            this.ground.render(ctx, this.camera);

            for (const platform of this.platforms) {
                platform.render(ctx, this.camera);
            }

            if (this.entrancePortal) {
                this.entrancePortal.render(ctx, this.camera);
            }

            if (this.exitPortal) {
                const obj = this.getObjectiveStatus();
                const lockText = !obj.isMet
                    ? `Terkunci! Musuh ${obj.kills}/${obj.minKills} • Koin ${obj.coins}/${obj.minCoins}`
                    : "";
                this.exitPortal.render(ctx, this.camera, {
                    isLocked: !obj.isMet,
                    lockText
                });
            }

            // Tangga digambar di depan tepi platform/portal agar mudah terlihat untuk dipanjat
            for (const ladder of this.ladders) {
                ladder.render(ctx, this.camera);
            }

            this.coinManager.render(ctx, this.camera);
            this.enemyManager.render(ctx, this.camera);
            this.projectileManager.render(ctx, this.camera);

            for (const entity of entities) {
                if (entity && typeof entity.render === "function") {
                    entity.render(ctx);
                }
            }

            this._renderWorldBoundaries(ctx);
            this.camera.resetTransform(ctx);
        }

        _renderWorldBoundaries(ctx) {
            const groundY = this.ground.getTopY(0) ?? this.height;
            const edgeWidth = 10;

            ctx.save();

            if (this.camera.x <= edgeWidth) {
                const leftGrad = ctx.createLinearGradient(0, 0, edgeWidth, 0);
                leftGrad.addColorStop(0, "rgba(56, 189, 248, 0.35)");
                leftGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
                ctx.fillStyle = leftGrad;
                ctx.fillRect(0, 0, edgeWidth, groundY);
            }

            if (this.camera.x + this.camera.viewportWidth >= this.width - edgeWidth) {
                const rightStart = this.width - edgeWidth;
                const rightGrad = ctx.createLinearGradient(rightStart, 0, this.width, 0);
                rightGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
                rightGrad.addColorStop(1, "rgba(56, 189, 248, 0.35)");
                ctx.fillStyle = rightGrad;
                ctx.fillRect(rightStart, 0, edgeWidth, groundY);
            }

            ctx.restore();
        }
    }

    WebForest.World = World;
})(window);
