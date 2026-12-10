(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Proyektil sihir (Ice / Fire Magic) yang ditembakkan saat player menggunakan
     * mode serangan sihir.
     */
    class MagicProjectile {
        constructor({ x, y, direction, speed = 560, element = "ice" }) {
            this.x = x;
            this.y = y;
            this.direction = direction >= 0 ? 1 : -1;
            this.speed = speed;
            this.element = element;
            this.radius = 15;
            this.life = 1.25;
            this.isExpired = false;
            this.pulse = 0;
        }

        getBounds() {
            return {
                x: this.x - this.radius,
                y: this.y - this.radius,
                width: this.radius * 2,
                height: this.radius * 2
            };
        }

        update(deltaTime, world) {
            this.x += this.direction * this.speed * deltaTime;
            this.life -= deltaTime;
            this.pulse += deltaTime * 16;

            if (
                this.life <= 0 ||
                (world && (this.x < 0 || this.x > world.width))
            ) {
                this.isExpired = true;
            }
        }

        render(ctx, camera) {
            if (
                this.isExpired ||
                (camera &&
                    !camera.isVisible({
                        x: this.x - this.radius * 2,
                        y: this.y - this.radius * 2,
                        width: this.radius * 4,
                        height: this.radius * 4
                    }))
            ) {
                return;
            }

            const isFire = this.element === "fire";
            const coreColor = isFire ? "#fef08a" : "#e0f2fe";
            const midColor = isFire ? "#f97316" : "#38bdf8";
            const outerColor = isFire
                ? "rgba(239, 68, 68, 0)"
                : "rgba(56, 189, 248, 0)";

            ctx.save();

            // Ekor cahaya sihir
            const tailX = this.x - this.direction * 34;
            const tailGrad = ctx.createLinearGradient(tailX, this.y, this.x, this.y);
            tailGrad.addColorStop(0, outerColor);
            tailGrad.addColorStop(
                1,
                isFire ? "rgba(251, 146, 60, 0.7)" : "rgba(125, 211, 252, 0.7)"
            );
            ctx.strokeStyle = tailGrad;
            ctx.lineWidth = 12;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(tailX, this.y);
            ctx.lineTo(this.x, this.y);
            ctx.stroke();

            // Bola energi utama
            const r = this.radius + Math.sin(this.pulse) * 2;
            const grad = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, r * 1.45);
            grad.addColorStop(0, coreColor);
            grad.addColorStop(0.5, midColor);
            grad.addColorStop(1, outerColor);

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(this.x, this.y, r * 1.45, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }
    }

    /**
     * Mengelola proyektil sihir dan partikel ledakannya saat mengenai enemy.
     */
    class ProjectileManager {
        constructor() {
            this.projectiles = [];
            this.bursts = [];
        }

        clear() {
            this.projectiles = [];
            this.bursts = [];
        }

        spawnMagic({ x, y, direction, speed, element }) {
            this.projectiles.push(
                new MagicProjectile({ x, y, direction, speed, element })
            );
        }

        _spawnBurst(x, y, element) {
            const color = element === "fire" ? "251, 146, 60" : "125, 211, 252";
            for (let i = 0; i < 10; i += 1) {
                const angle = (Math.PI * 2 * i) / 10;
                const speed = 80 + Math.random() * 90;
                this.bursts.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    life: 0.32,
                    maxLife: 0.32,
                    size: 4,
                    color
                });
            }
        }

        update(deltaTime, world, enemyManager, soundManager) {
            for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
                const proj = this.projectiles[i];
                proj.update(deltaTime, world);

                if (!proj.isExpired && enemyManager) {
                    const projBox = proj.getBounds();
                    for (const enemy of enemyManager.enemies) {
                        if (enemy.intersects(projBox)) {
                            enemyManager.damageEnemy(enemy, 1, soundManager);
                            proj.isExpired = true;
                            this._spawnBurst(proj.x, proj.y, proj.element);
                            break;
                        }
                    }
                }

                if (proj.isExpired) {
                    this.projectiles.splice(i, 1);
                }
            }

            for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
                const b = this.bursts[i];
                b.life -= deltaTime;
                if (b.life <= 0) {
                    this.bursts.splice(i, 1);
                    continue;
                }
                b.x += b.vx * deltaTime;
                b.y += b.vy * deltaTime;
            }
        }

        render(ctx, camera) {
            for (const proj of this.projectiles) {
                proj.render(ctx, camera);
            }

            if (this.bursts.length === 0) {
                return;
            }

            ctx.save();
            for (const b of this.bursts) {
                const alpha = Math.max(0, b.life / b.maxLife);
                ctx.fillStyle = `rgba(${b.color}, ${alpha.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(b.x, b.y, b.size * alpha, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }

    WebForest.MagicProjectile = MagicProjectile;
    WebForest.ProjectileManager = ProjectileManager;
})(window);
