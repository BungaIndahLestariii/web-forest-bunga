(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    const ATTACK_MODE_LABELS = {
        melee: { text: "Attack: Tanpa Senjata (Q)", cls: "mode-melee" },
        fire: { text: "Attack: Sihir Api (Q)", cls: "mode-fire" },
        ice: { text: "Attack: Sihir Salju (Q)", cls: "mode-ice" },
        blade: { text: "Attack: Pedang/Tombak (Q)", cls: "mode-blade" }
    };

    /**
     * Koordinator utama game: mengatur 3 level (Forest, Cave, Dungeon),
     * misi minimum musuh & koin, nyawa hati player, timer level, dan ringkasan hasil.
     */
    class Game {
        constructor(config) {
            this.config = config;
            this.canvasManager = new WebForest.CanvasManager(config.canvas);
            this.assetLoader = new WebForest.AssetLoader();
            this.soundManager = new WebForest.SoundManager();
            this.inputHandler = new WebForest.InputHandler({
                onUserGesture: () => this.soundManager.unlock()
            });

            this.world = new WebForest.World({
                config,
                assetLoader: this.assetLoader
            });
            this.player = new WebForest.Player({
                config: config.player,
                assetLoader: this.assetLoader,
                soundManager: this.soundManager
            });

            this.gameLoop = new WebForest.GameLoop({
                maxDeltaTime: config.loop.maxDeltaTime,
                onUpdate: this.update.bind(this),
                onRender: this.render.bind(this)
            });

            this.currentLevelIndex = config.scene.activeLevelIndex || 0;
            this.isReady = false;
            this.isLevelComplete = false;
            this.isVictory = false;
            this.isGameOver = false;
            this.levelElapsedSeconds = 0;
            this.transitionCooldown = 0;
            this.lockedHintCooldown = 0;
            this.bannerTimer = 0;
            this.loadErrors = [];

            this._bindHudElements();
        }

        _bindHudElements() {
            this.hud = {
                levelTitle: document.getElementById("hud-level-title"),
                hearts: document.getElementById("hud-hearts"),
                killCount: document.getElementById("hud-kill-count"),
                coinCount: document.getElementById("hud-coin-count"),
                timer: document.getElementById("hud-timer"),
                modeBtn: document.getElementById("hud-mode-btn"),
                muteBtn: document.getElementById("hud-mute-btn"),
                levelButtons: Array.from(
                    document.querySelectorAll("[data-level-index]")
                ),
                banner: document.getElementById("level-banner"),
                bannerTitle: document.getElementById("level-banner-title"),
                bannerSubtitle: document.getElementById("level-banner-subtitle"),
                summaryModal: document.getElementById("level-summary-modal"),
                summaryTitle: document.getElementById("summary-title"),
                summarySubtitle: document.getElementById("summary-subtitle"),
                summaryKills: document.getElementById("summary-kills"),
                summaryTime: document.getElementById("summary-time"),
                summaryCoins: document.getElementById("summary-coins"),
                summaryNextBtn: document.getElementById("summary-next-btn"),
                summaryRetryBtn: document.getElementById("summary-retry-btn"),
                shortcuts: {
                    moveLeft: document.getElementById("sc-move-left"),
                    moveRight: document.getElementById("sc-move-right"),
                    climb: document.getElementById("sc-climb"),
                    jump: document.getElementById("sc-jump"),
                    attack: document.getElementById("sc-attack"),
                    switchMode: document.getElementById("sc-switch-mode"),
                    shield: document.getElementById("sc-shield"),
                    mute: document.getElementById("sc-mute")
                }
            };

            if (this.hud.modeBtn) {
                this.hud.modeBtn.addEventListener("click", () => {
                    this.soundManager.unlock();
                    this.player.toggleAttackMode();
                    this._syncHud();
                });
            }

            if (this.hud.muteBtn) {
                this.hud.muteBtn.addEventListener("click", () => {
                    this.soundManager.unlock();
                    this.soundManager.toggleMute();
                    this._syncHud();
                });
            }

            if (this.hud.summaryNextBtn) {
                this.hud.summaryNextBtn.addEventListener("click", () => {
                    this.soundManager.unlock();
                    this._advanceAfterSummary();
                });
            }

            if (this.hud.summaryRetryBtn) {
                this.hud.summaryRetryBtn.addEventListener("click", () => {
                    this.soundManager.unlock();
                    this.startLevel(this.currentLevelIndex);
                });
            }

            this.hud.levelButtons.forEach((btn) => {
                btn.addEventListener("click", () => {
                    const idx = Number(btn.getAttribute("data-level-index"));
                    if (!Number.isNaN(idx)) {
                        this.soundManager.unlock();
                        this.startLevel(idx);
                    }
                });
            });
        }

        async init() {
            this._renderLoadingScreen(0);

            const { errors } = await this.assetLoader.loadImages(
                this.config.assets.images,
                (progress) => {
                    this._renderLoadingScreen(progress.ratio);
                },
                {
                    keyOutBlackBorderKeys:
                        this.config.assets.keyOutBlackBorderKeys || []
                }
            );

            this.loadErrors = errors;
            if (errors.length > 0) {
                errors.forEach((item) => {
                    global.console.warn(item.error.message);
                });
            }

            this.startLevel(this.currentLevelIndex, { playSound: false });
            this.isReady = true;
            this.render();
            this.gameLoop.start();
        }

        startLevel(levelIndex, { playSound = true } = {}) {
            const levels = this.config.levels;
            if (!levels || levelIndex < 0 || levelIndex >= levels.length) {
                return;
            }

            this.currentLevelIndex = levelIndex;
            this.isLevelComplete = false;
            this.isVictory = false;
            this.isGameOver = false;
            this.levelElapsedSeconds = 0;
            this.transitionCooldown = 0.6;
            this.lockedHintCooldown = 0;

            const levelConfig = levels[levelIndex];
            this.world.loadLevel(levelConfig);

            const spawnSurfaceY = levelConfig.spawnOnSurface
                ? levelConfig.entrance.surfaceY
                : null;
            this.player.spawnOnGround(this.world, levelConfig.spawnX, {
                withSpawnEffect: true,
                resetHp: true,
                surfaceY: spawnSurfaceY
            });
            this.world.camera.follow(this.player, 0);

            if (playSound) {
                this.soundManager.playPortal();
            }

            this._hideSummaryModal();

            const obj = this.world.getObjectiveStatus();
            this._showBanner(
                levelConfig.title,
                `Misi: Kalahkan min. ${obj.minKills} musuh & kumpulkan min. ${obj.minCoins} koin!`,
                2.4
            );
            this._syncHud();
        }

        _advanceAfterSummary() {
            if (this.isVictory) {
                this.startLevel(0);
            } else {
                const nextIndex = this.currentLevelIndex + 1;
                if (nextIndex < this.config.levels.length) {
                    this.startLevel(nextIndex);
                } else {
                    this.startLevel(0);
                }
            }
        }

        _formatClock(seconds) {
            const totalSec = Math.max(0, Math.floor(seconds));
            const mins = Math.floor(totalSec / 60);
            const secs = totalSec % 60;
            return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
        }

        _formatVerboseDuration(seconds) {
            const safe = Math.max(0, seconds);
            const mins = Math.floor(safe / 60);
            const secs = safe - mins * 60;
            if (mins > 0) {
                return `${mins} menit ${Math.round(secs)} detik`;
            }
            return `${secs.toFixed(1)} detik`;
        }

        _showBanner(title, subtitle, duration = 2.0) {
            if (!this.hud.banner) {
                return;
            }
            if (this.hud.bannerTitle) {
                this.hud.bannerTitle.textContent = title;
            }
            if (this.hud.bannerSubtitle) {
                this.hud.bannerSubtitle.textContent = subtitle;
            }
            this.hud.banner.classList.add("is-visible");
            this.bannerTimer = duration;
        }

        _hideBanner() {
            if (this.hud.banner) {
                this.hud.banner.classList.remove("is-visible");
            }
        }

        _showSummaryModal({ title, subtitle, isGameOver = false, isFinalVictory = false }) {
            if (!this.hud.summaryModal) {
                return;
            }
            const obj = this.world.getObjectiveStatus();

            if (this.hud.summaryTitle) {
                this.hud.summaryTitle.textContent = title;
            }
            if (this.hud.summarySubtitle) {
                this.hud.summarySubtitle.textContent = subtitle;
            }
            if (this.hud.summaryKills) {
                this.hud.summaryKills.textContent = `${obj.kills} / ${obj.totalEnemies} Musuh`;
            }
            if (this.hud.summaryTime) {
                this.hud.summaryTime.textContent = this._formatVerboseDuration(
                    this.levelElapsedSeconds
                );
            }
            if (this.hud.summaryCoins) {
                this.hud.summaryCoins.textContent = `${obj.coins} / ${obj.totalCoins} Koin`;
            }

            if (this.hud.summaryNextBtn) {
                this.hud.summaryNextBtn.hidden = isGameOver;
                this.hud.summaryNextBtn.textContent = isFinalVictory
                    ? "Main Lagi dari Level 1 (Enter)"
                    : "Lanjut ke Level Berikutnya (Enter)";
            }

            if (this.hud.summaryRetryBtn) {
                this.hud.summaryRetryBtn.textContent = isGameOver
                    ? "Coba Lagi Level Ini (R)"
                    : "Ulangi Level Ini (R)";
            }

            this.hud.summaryModal.classList.toggle("is-gameover", isGameOver);
            this.hud.summaryModal.classList.add("is-visible");
        }

        _hideSummaryModal() {
            if (this.hud.summaryModal) {
                this.hud.summaryModal.classList.remove("is-visible", "is-gameover");
            }
        }

        _syncHud() {
            const level = this.config.levels[this.currentLevelIndex];
            if (this.hud.levelTitle && level) {
                this.hud.levelTitle.textContent = `${level.title} (${level.number}/${this.config.levels.length})`;
            }

            if (this.hud.hearts) {
                let html = "";
                for (let i = 0; i < this.player.maxHp; i += 1) {
                    const active = i < this.player.hp;
                    html += `<span class="heart ${active ? "is-full" : "is-empty"}" aria-hidden="true">♥</span>`;
                }
                this.hud.hearts.innerHTML = html;
                this.hud.hearts.setAttribute(
                    "aria-label",
                    `Darah: ${this.player.hp} dari ${this.player.maxHp}`
                );
            }

            const obj = this.world.getObjectiveStatus();
            if (this.hud.killCount) {
                this.hud.killCount.textContent = `${obj.kills}/${obj.minKills} (Total ${obj.totalEnemies})`;
                const pill = this.hud.killCount.closest(".hud-pill");
                if (pill) {
                    pill.classList.toggle("is-complete", obj.killsMet);
                }
            }

            if (this.hud.coinCount) {
                this.hud.coinCount.textContent = `${obj.coins}/${obj.minCoins} (Total ${obj.totalCoins})`;
                const pill = this.hud.coinCount.closest(".hud-pill");
                if (pill) {
                    pill.classList.toggle("is-complete", obj.coinsMet);
                }
            }

            if (this.hud.timer) {
                this.hud.timer.textContent = this._formatClock(
                    this.levelElapsedSeconds
                );
            }

            if (this.hud.modeBtn) {
                const info =
                    ATTACK_MODE_LABELS[this.player.attackMode] ||
                    ATTACK_MODE_LABELS.melee;
                this.hud.modeBtn.textContent = info.text;
                this.hud.modeBtn.classList.remove(
                    "mode-melee",
                    "mode-fire",
                    "mode-ice",
                    "mode-blade"
                );
                this.hud.modeBtn.classList.add(info.cls);
            }

            if (this.hud.muteBtn) {
                const muted = this.soundManager.isMuted;
                this.hud.muteBtn.textContent = muted ? "Suara: OFF (M)" : "Suara: ON (M)";
                this.hud.muteBtn.classList.toggle("is-muted", muted);
            }

            this.hud.levelButtons.forEach((btn) => {
                const idx = Number(btn.getAttribute("data-level-index"));
                btn.classList.toggle("is-active", idx === this.currentLevelIndex);
            });
        }

        _syncShortcutHighlights() {
            const sc = this.hud.shortcuts;
            if (!sc) {
                return;
            }
            if (sc.moveLeft) {
                sc.moveLeft.classList.toggle("is-active", this.inputHandler.isLeftPressed());
            }
            if (sc.moveRight) {
                sc.moveRight.classList.toggle("is-active", this.inputHandler.isRightPressed());
            }
            if (sc.climb) {
                sc.climb.classList.toggle(
                    "is-active",
                    this.player.isClimbing ||
                        this.inputHandler.isUpPressed() ||
                        this.inputHandler.isDownPressed()
                );
            }
            if (sc.jump) {
                sc.jump.classList.toggle("is-active", this.inputHandler.isDown("Space"));
            }
            if (sc.attack) {
                sc.attack.classList.toggle(
                    "is-active",
                    this.player.isAttacking ||
                        this.inputHandler.isDown("KeyJ") ||
                        this.inputHandler.isDown("KeyF")
                );
            }
            if (sc.switchMode) {
                sc.switchMode.classList.remove(
                    "mode-melee",
                    "mode-fire",
                    "mode-ice",
                    "mode-blade"
                );
                const info =
                    ATTACK_MODE_LABELS[this.player.attackMode] ||
                    ATTACK_MODE_LABELS.melee;
                sc.switchMode.classList.add(info.cls);
            }
            if (sc.shield) {
                sc.shield.classList.toggle("is-active", this.player.isShielding);
            }
            if (sc.mute) {
                sc.mute.classList.toggle("is-muted", this.soundManager.isMuted);
            }
        }

        update(deltaTime) {
            if (!this.isReady) {
                this.inputHandler.endFrame();
                return;
            }

            if (this.inputHandler.isMuteJustPressed()) {
                this.soundManager.toggleMute();
                this._syncHud();
            }

            const shortcutLevel = this.inputHandler.getLevelShortcutIndex();
            if (shortcutLevel !== null) {
                this.startLevel(shortcutLevel);
                this.inputHandler.endFrame();
                return;
            }

            if (this.isLevelComplete || this.isGameOver) {
                if (this.isGameOver) {
                    this.player.update(deltaTime, this.world, null);
                }
                if (this.inputHandler.isRestartJustPressed()) {
                    this.startLevel(this.currentLevelIndex);
                } else if (
                    this.isLevelComplete &&
                    this.inputHandler.isConfirmJustPressed()
                ) {
                    this._advanceAfterSummary();
                }
                this._syncShortcutHighlights();
                this.inputHandler.endFrame();
                return;
            }

            this.levelElapsedSeconds += deltaTime;

            if (this.bannerTimer > 0) {
                this.bannerTimer -= deltaTime;
                if (this.bannerTimer <= 0) {
                    this._hideBanner();
                }
            }

            if (this.transitionCooldown > 0) {
                this.transitionCooldown -= deltaTime;
            }
            if (this.lockedHintCooldown > 0) {
                this.lockedHintCooldown -= deltaTime;
            }

            this.player.update(deltaTime, this.world, this.inputHandler);
            this.world.update(deltaTime, this.player, this.soundManager);
            this.world.camera.follow(this.player, deltaTime);

            if (this.player.isDead && !this.isGameOver) {
                this.isGameOver = true;
                this._hideBanner();
                this._showSummaryModal({
                    title: "Kamu Kalah!",
                    subtitle: "Darah (hati) habis terkena serangan musuh.",
                    isGameOver: true
                });
            } else if (
                this.transitionCooldown <= 0 &&
                this.world.checkExitReached(this.player)
            ) {
                const obj = this.world.getObjectiveStatus();
                if (obj.isMet) {
                    this.isLevelComplete = true;
                    const isFinal =
                        this.currentLevelIndex >= this.config.levels.length - 1;
                    this.isVictory = isFinal;
                    this.soundManager.playPortal();
                    this._hideBanner();
                    this._showSummaryModal({
                        title: isFinal
                            ? "Selamat! Semua 3 Level Selesai!"
                            : `${this.world.currentLevel.name} Selesai!`,
                        subtitle: isFinal
                            ? "Kamu telah menaklukkan Forest, Cave, dan Dungeon!"
                            : "Misi level terpenuhi! Siap menuju area berikutnya.",
                        isGameOver: false,
                        isFinalVictory: isFinal
                    });
                } else if (this.lockedHintCooldown <= 0) {
                    this.lockedHintCooldown = 1.4;
                    this.soundManager.playLocked();
                    this._showBanner(
                        "Pintu Keluar Masih Terkunci!",
                        `Syarat: Bunuh ${obj.kills}/${obj.minKills} musuh & ambil ${obj.coins}/${obj.minCoins} koin.`,
                        1.8
                    );
                }
            }

            this._syncHud();
            this._syncShortcutHighlights();
            this.inputHandler.endFrame();
        }

        render() {
            const ctx = this.canvasManager.getContext();
            this.canvasManager.clear();

            if (!this.isReady) {
                this._renderLoadingScreen(this.assetLoader.getProgress().ratio);
                return;
            }

            this.world.render(ctx, [this.player]);
        }

        _renderLoadingScreen(ratio) {
            const ctx = this.canvasManager.getContext();
            const { width, height } = this.canvasManager.getLogicalSize();

            this.canvasManager.clear();

            ctx.save();
            ctx.fillStyle = "#94a3b8";
            ctx.font = "600 18px system-ui, -apple-system, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const percent = Math.round((ratio || 0) * 100);
            ctx.fillText(`Memuat aset... ${percent}%`, width / 2, height / 2);
            ctx.restore();
        }

        destroy() {
            this.gameLoop.stop();
            this.inputHandler.destroy();
            this.canvasManager.destroy();
        }
    }

    WebForest.Game = Game;
})(window);
