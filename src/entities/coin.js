(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Koin emas animasi yang ditempatkan di atas ground dan setiap flying platform.
     * Menghasilkan efek partikel kilau dan suara saat diambil player.
     */
    class Coin {
        constructor({ x, y, radius = 14 }) {
            this.x = x; // Pusat X
            this.y = y; // Pusat Y dasar
            this.radius = radius;
            this.collected = false;
            this.timer = Math.random() * Math.PI * 2;
        }

        getBounds() {
            return {
                x: this.x - this.radius,
                y: this.y - this.radius,
                width: this.radius * 2,
                height: this.radius * 2
            };
        }

        intersects(entity) {
            if (this.collected) {
                return false;
            }
            const box = this.getBounds();
            return (
                entity.x < box.x + box.width &&
                entity.x + entity.width > box.x &&
                entity.y < box.y + box.height &&
                entity.y + entity.height > box.y
            );
        }

        update(deltaTime) {
            if (!this.collected) {
                this.timer += deltaTime * 4;
            }
        }

        render(ctx, camera) {
            if (this.collected) {
                return;
            }
            const bobY = this.y + Math.sin(this.timer * 1.1) * 4;
            if (
                camera &&
                !camera.isVisible({
                    x: this.x - this.radius - 6,
                    y: bobY - this.radius - 6,
                    width: this.radius * 2 + 12,
                    height: this.radius * 2 + 12
                })
            ) {
                return;
            }

            // Efek berputar 3D semu dengan osilasi lebar elips
            const spinScale = Math.max(0.24, Math.abs(Math.cos(this.timer)));
            const rx = this.radius * spinScale;
            const ry = this.radius;

            ctx.save();

            // Kilau lembut di belakang koin
            const glow = ctx.createRadialGradient(
                this.x,
                bobY,
                2,
                this.x,
                bobY,
                this.radius * 1.65
            );
            glow.addColorStop(0, "rgba(250, 204, 21, 0.35)");
            glow.addColorStop(1, "rgba(250, 204, 21, 0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(this.x, bobY, this.radius * 1.65, 0, Math.PI * 2);
            ctx.fill();

            // Badan koin emas
            const bodyGrad = ctx.createLinearGradient(
                this.x - rx,
                bobY - ry,
                this.x + rx,
                bobY + ry
            );
            bodyGrad.addColorStop(0, "#fef08a");
            bodyGrad.addColorStop(0.5, "#facc15");
            bodyGrad.addColorStop(1, "#ca8a04");

            ctx.fillStyle = bodyGrad;
            ctx.strokeStyle = "#854d0e";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(this.x, bobY, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Garis ukiran bagian dalam koin
            if (rx > 5) {
                ctx.strokeStyle = "rgba(254, 249, 195, 0.75)";
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.ellipse(this.x, bobY, rx * 0.62, ry * 0.68, 0, 0, Math.PI * 2);
                ctx.stroke();
            }

            ctx.restore();
        }
    }

    /**
     * Mengelola koleksi koin dan partikel kilau saat koin diambil.
     */
    class CoinManager {
        constructor() {
            this.coins = [];
            this.particles = [];
        }

        clear() {
            this.coins = [];
            this.particles = [];
        }

        populateForLevel({ groundCoins = [], groundY = 610, platforms = [] }) {
            this.clear();

            // Koin di atas ground
            for (const x of groundCoins) {
                this.coins.push(new Coin({ x, y: groundY - 26 }));
            }

            // Koin di setiap flying platform (2-3 koin berjajar rapi di atas pijakan)
            for (const plat of platforms) {
                const bounds = plat.getColliderBounds();
                const count = bounds.width >= 180 ? 3 : 2;
                const spacing = Math.min(46, bounds.width / (count + 0.5));
                const startX =
                    bounds.x + bounds.width / 2 - ((count - 1) * spacing) / 2;

                for (let i = 0; i < count; i += 1) {
                    this.coins.push(
                        new Coin({
                            x: Math.round(startX + i * spacing),
                            y: bounds.y - 26
                        })
                    );
                }
            }
        }

        getTotalCount() {
            return this.coins.length;
        }

        getCollectedCount() {
            let count = 0;
            for (const coin of this.coins) {
                if (coin.collected) {
                    count += 1;
                }
            }
            return count;
        }

        update(deltaTime, player, soundManager) {
            for (const coin of this.coins) {
                coin.update(deltaTime);
                if (player && coin.intersects(player)) {
                    coin.collected = true;
                    this._spawnCollectBurst(coin.x, coin.y);
                    if (soundManager) {
                        soundManager.playCoin();
                    }
                }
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
                p.vy += 260 * deltaTime;
            }
        }

        _spawnCollectBurst(x, y) {
            for (let i = 0; i < 8; i += 1) {
                const angle = (Math.PI * 2 * i) / 8;
                const speed = 70 + Math.random() * 70;
                this.particles.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 40,
                    life: 0.38,
                    maxLife: 0.38,
                    size: 3.5
                });
            }
        }

        render(ctx, camera) {
            for (const coin of this.coins) {
                coin.render(ctx, camera);
            }

            if (this.particles.length === 0) {
                return;
            }

            ctx.save();
            for (const p of this.particles) {
                const alpha = Math.max(0, p.life / p.maxLife);
                ctx.fillStyle = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }

    WebForest.Coin = Coin;
    WebForest.CoinManager = CoinManager;
})(window);
