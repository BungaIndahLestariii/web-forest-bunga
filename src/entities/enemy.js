(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Entitas musuh (Snowman Guard / Snowman Warrior) yang menapak dan berpatroli
     * di atas ground maupun flying platform.
     */
    class Enemy {
        constructor({
            typeConfig,
            assetLoader,
            x,
            y,
            patrolMinX,
            patrolMaxX,
            initialFacing = "left"
        }) {
            this.config = typeConfig;
            this.width = typeConfig.colliderWidth;
            this.height = typeConfig.colliderHeight;
            this.displayHeight = typeConfig.displayHeight;
            this.speed = typeConfig.speed;
            this.maxHp = typeConfig.hp;
            this.hp = typeConfig.hp;

            this.x = x;
            this.y = y;
            this.velocityY = 0;
            this.patrolMinX = patrolMinX;
            this.patrolMaxX = Math.max(patrolMinX, patrolMaxX);
            this.facing = initialFacing === "right" ? "right" : "left";

            this.isGrounded = false;
            this.isDead = false;
            this.hitFlashTimer = 0;
            this.invulnerableTimer = 0;

            this.animator = new WebForest.SpriteAnimator({
                animations: typeConfig.animations,
                assetLoader,
                initialState: "walk"
            });
        }

        getBounds() {
            return {
                x: this.x,
                y: this.y,
                width: this.width,
                height: this.height
            };
        }

        intersects(entity) {
            if (this.isDead) {
                return false;
            }
            return (
                entity.x < this.x + this.width &&
                entity.x + entity.width > this.x &&
                entity.y < this.y + this.height &&
                entity.y + entity.height > this.y
            );
        }

        takeDamage(amount, soundManager) {
            if (this.isDead || this.invulnerableTimer > 0) {
                return false;
            }
            this.hp = Math.max(0, this.hp - amount);
            this.hitFlashTimer = 0.16;
            this.invulnerableTimer = 0.2;

            if (this.hp <= 0) {
                this.isDead = true;
                if (soundManager) {
                    soundManager.playEnemyDefeat();
                }
                return true;
            }

            if (soundManager) {
                soundManager.playEnemyHit();
            }
            return false;
        }

        update(deltaTime, world) {
            if (this.isDead) {
                return;
            }

            if (this.hitFlashTimer > 0) {
                this.hitFlashTimer -= deltaTime;
            }
            if (this.invulnerableTimer > 0) {
                this.invulnerableTimer -= deltaTime;
            }

            // Patroli kiri-kanan di dalam batas ground atau flying platform tempat berdiri
            const dir = this.facing === "right" ? 1 : -1;
            this.x += dir * this.speed * deltaTime;

            if (this.x <= this.patrolMinX) {
                this.x = this.patrolMinX;
                this.facing = "right";
            } else if (this.x >= this.patrolMaxX) {
                this.x = this.patrolMaxX;
                this.facing = "left";
            }

            // Gravitasi dan collision agar selalu menapak tepat di atas ground/platform
            this.velocityY = Math.min(this.velocityY + 1650 * deltaTime, 950);
            const prevBottomY = this.y + this.height;
            this.y += this.velocityY * deltaTime;

            if (world) {
                const hit = world.resolveSurfaceCollision(this, prevBottomY);
                this.isGrounded = hit.grounded;
            }

            this.animator.update(deltaTime);
        }

        render(ctx, camera) {
            if (this.isDead) {
                return;
            }

            const current = this.animator.getCurrentFrame();
            if (!current || !current.image) {
                return;
            }

            const imgWidth = current.image.naturalWidth || current.image.width;
            if (imgWidth === 0) {
                return;
            }

            const { frame, image, sourceFacing } = current;
            const aspectRatio = frame.w / frame.h;
            const drawHeight = this.displayHeight;
            const drawWidth = drawHeight * aspectRatio;
            const centerX = this.x + this.width / 2;
            const bottomY = this.y + this.height;

            if (
                camera &&
                !camera.isVisible({
                    x: centerX - drawWidth / 2,
                    y: bottomY - drawHeight,
                    width: drawWidth,
                    height: drawHeight
                })
            ) {
                return;
            }

            ctx.save();
            ctx.translate(centerX, bottomY);

            if (this.facing !== sourceFacing) {
                ctx.scale(-1, 1);
            }

            if (this.hitFlashTimer > 0) {
                ctx.filter = "brightness(1.85)";
            }

            ctx.drawImage(
                image,
                frame.x,
                frame.y,
                frame.w,
                frame.h,
                -drawWidth / 2,
                -drawHeight,
                drawWidth,
                drawHeight
            );

            ctx.restore();

            // Bar HP mini di atas musuh jika sudah menerima damage
            if (this.hp < this.maxHp) {
                const barW = 44;
                const barH = 5;
                const barX = centerX - barW / 2;
                const barY = bottomY - drawHeight - 10;
                ctx.save();
                ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
                ctx.fillRect(barX, barY, barW, barH);
                ctx.fillStyle = "#ef4444";
                ctx.fillRect(barX, barY, (barW * this.hp) / this.maxHp, barH);
                ctx.restore();
            }
        }
    }

    /**
     * Mengelola semua enemy di level aktif beserta partikel efek saat musuh dikalahkan.
     */
    class EnemyManager {
        constructor({ enemyTypes, assetLoader }) {
            this.enemyTypes = enemyTypes;
            this.assetLoader = assetLoader;
            this.enemies = [];
            this.particles = [];
        }

        clear() {
            this.enemies = [];
            this.particles = [];
        }

        populateForLevel({ enemySpecs = [], groundY = 610, platforms = [] }) {
            this.clear();

            for (const spec of enemySpecs) {
                const typeConfig = this.enemyTypes[spec.type];
                if (!typeConfig) {
                    continue;
                }

                if (spec.surface === "platform") {
                    const platform = platforms[spec.platformIndex];
                    if (!platform) {
                        continue;
                    }
                    const bounds = platform.getColliderBounds();
                    const usableWidth = bounds.width - typeConfig.colliderWidth - 12;
                    if (usableWidth <= 8) {
                        continue;
                    }
                    const patrolMinX = bounds.x + 6;
                    const patrolMaxX = bounds.x + bounds.width - typeConfig.colliderWidth - 6;
                    const startX = (patrolMinX + patrolMaxX) / 2;
                    const startY = bounds.y - typeConfig.colliderHeight;

                    this.enemies.push(
                        new Enemy({
                            typeConfig,
                            assetLoader: this.assetLoader,
                            x: startX,
                            y: startY,
                            patrolMinX,
                            patrolMaxX,
                            initialFacing: spec.facing || "left"
                        })
                    );
                } else {
                    const minX = spec.minX ?? 360;
                    const maxX = (spec.maxX ?? 1200) - typeConfig.colliderWidth;
                    const startX = Math.min(Math.max(spec.x ?? minX, minX), maxX);
                    const startY = groundY - typeConfig.colliderHeight;

                    this.enemies.push(
                        new Enemy({
                            typeConfig,
                            assetLoader: this.assetLoader,
                            x: startX,
                            y: startY,
                            patrolMinX: minX,
                            patrolMaxX: maxX,
                            initialFacing: spec.facing || "left"
                        })
                    );
                }
            }
        }

        getTotalCount() {
            return this.enemies.length;
        }

        getDefeatedCount() {
            let count = 0;
            for (const enemy of this.enemies) {
                if (enemy.isDead) {
                    count += 1;
                }
            }
            return count;
        }

        getAliveCount() {
            let count = 0;
            for (const enemy of this.enemies) {
                if (!enemy.isDead) {
                    count += 1;
                }
            }
            return count;
        }

        damageEnemy(enemy, amount, soundManager) {
            const defeated = enemy.takeDamage(amount, soundManager);
            if (defeated) {
                this._spawnDefeatParticles(
                    enemy.x + enemy.width / 2,
                    enemy.y + enemy.height / 2
                );
            }
            return defeated;
        }

        _spawnDefeatParticles(x, y) {
            for (let i = 0; i < 12; i += 1) {
                const angle = (Math.PI * 2 * i) / 12;
                const speed = 90 + Math.random() * 110;
                this.particles.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 60,
                    life: 0.45,
                    maxLife: 0.45,
                    size: 4.5
                });
            }
        }

        update(deltaTime, world) {
            for (const enemy of this.enemies) {
                enemy.update(deltaTime, world);
            }

            for (let i = this.particles.length - 1; i >= 0; i -= 1) {
                const p = this.particles[i];
                p.life -= deltaTime;
                if (p.life <= 0) {
                    this.particles.splice(i, 1);
                    continue;
                }
                p.x += p.vx * deltaTime;
                p.y += p.vy * deltaTime;
                p.vy += 320 * deltaTime;
            }
        }

        render(ctx, camera) {
            for (const enemy of this.enemies) {
                enemy.render(ctx, camera);
            }

            if (this.particles.length === 0) {
                return;
            }

            ctx.save();
            for (const p of this.particles) {
                const alpha = Math.max(0, p.life / p.maxLife);
                ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }

    WebForest.Enemy = Enemy;
    WebForest.EnemyManager = EnemyManager;
})(window);
