(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Entitas karakter utama (Player).
     * Mengelola HP/hati, animasi hurt/dead, panjat tangga, spawn teleport baru,
     * serta 4 mode serangan bergantian (Tanpa Senjata -> Sihir Api -> Sihir Salju -> Pedang/Tombak).
     */
    class Player {
        constructor({ config, assetLoader, soundManager }) {
            this.config = config;
            this.physics = config.physics;
            this.assetLoader = assetLoader;
            this.soundManager = soundManager || null;
            this.width = config.colliderWidth;
            this.height = config.colliderHeight;
            this.displayHeight = config.displayHeight;

            this.maxHp = config.maxHp || 5;
            this.hp = this.maxHp;
            this.isDead = false;

            this.x = config.spawnX;
            this.y = 0;
            this.velocityX = 0;
            this.velocityY = 0;

            this.facing = config.defaultFacing === "left" ? "left" : "right";
            this.state = config.defaultState || "idle";
            this.attackModes = config.attackModes || ["melee", "fire", "ice", "blade"];
            this.attackModeIndex = Math.max(
                0,
                this.attackModes.indexOf(config.defaultAttackMode || "melee")
            );
            this.attackMode = this.attackModes[this.attackModeIndex];

            this.isGrounded = false;
            this.isClimbing = false;
            this.activeLadder = null;
            this.climbSoundTimer = 0;
            this.climbAnimTimer = 0;

            this.jumpsRemaining = this.physics.maxJumps;
            this.idleTimer = 0;

            this.isAttacking = false;
            this.attackTimer = 0;
            this.activeAttackAnim = "attack";
            this.isShielding = false;
            this.hurtAnimTimer = 0;
            this.hurtInvulnTimer = 0;
            this.knockbackVx = 0;
            this.knockbackTimer = 0;
            this.spawnEffectTimer = 0;
            this.spawnEffectDuration = config.spawnEffectDuration || 0.95;
            this._lastFootstepFrame = -1;

            this.animator = new WebForest.SpriteAnimator({
                animations: config.animations,
                assetLoader,
                initialState: this.state
            });
        }

        spawnOnGround(
            world,
            spawnX = this.config.spawnX,
            { withSpawnEffect = true, resetHp = true, surfaceY = null } = {}
        ) {
            if (resetHp) {
                this.hp = this.maxHp;
                this.isDead = false;
            }

            this.x = spawnX;
            const targetTopY =
                typeof surfaceY === "number"
                    ? surfaceY
                    : world.ground.getTopY(this.x);
            const fallbackTopY = world.height - this.height;

            this.y =
                typeof targetTopY === "number"
                    ? targetTopY - this.height
                    : fallbackTopY;
            this.velocityX = 0;
            this.velocityY = 0;
            this.isAttacking = false;
            this.attackTimer = 0;
            this.isShielding = false;
            this.isClimbing = false;
            this.activeLadder = null;
            this.hurtAnimTimer = 0;
            this.knockbackVx = 0;
            this.knockbackTimer = 0;
            this.hurtInvulnTimer = 0.7;
            this._lastFootstepFrame = -1;
            this.facing = this.config.defaultFacing === "left" ? "left" : "right";

            const collision = world.resolveSurfaceCollision(this);
            this.isGrounded = collision.grounded;
            this.jumpsRemaining = this.isGrounded
                ? this.physics.maxJumps
                : Math.max(0, this.physics.maxJumps - 1);

            world.clampEntityToBounds(this);
            this.setState("idle", { reset: true });

            if (withSpawnEffect) {
                this.triggerSpawnEffect();
            }
        }

        triggerSpawnEffect() {
            this.spawnEffectTimer = this.spawnEffectDuration;
        }

        setFacing(direction) {
            if (direction === "left" || direction === "right") {
                this.facing = direction;
            }
        }

        /**
         * Mengganti mode attack sesuai urutan:
         * Tanpa Senjata (melee) -> Sihir Api (fire) -> Sihir Salju (ice) -> Pedang/Tombak (blade).
         */
        toggleAttackMode() {
            this.attackModeIndex =
                (this.attackModeIndex + 1) % this.attackModes.length;
            this.attackMode = this.attackModes[this.attackModeIndex];
            if (this.soundManager) {
                this.soundManager.playModeSwitch();
            }
            return this.attackMode;
        }

        setAttackMode(mode) {
            const idx = this.attackModes.indexOf(mode);
            if (idx !== -1) {
                this.attackModeIndex = idx;
                this.attackMode = mode;
            }
        }

        setState(stateName, options) {
            if (this.animator.play(stateName, options)) {
                this.state = stateName;
                if (stateName !== "idle") {
                    this.idleTimer = 0;
                }
                if (stateName !== "walk") {
                    this._lastFootstepFrame = -1;
                }
            }
        }

        tryJump() {
            if (this.isDead) {
                return false;
            }

            if (this.isClimbing) {
                this.isClimbing = false;
                this.activeLadder = null;
                this.velocityY = -this.physics.jumpForce * 0.92;
                this.isGrounded = false;
                this.jumpsRemaining = Math.max(0, this.physics.maxJumps - 1);
                this.setState("jump", { reset: true });
                if (this.soundManager) {
                    this.soundManager.playJump();
                }
                return true;
            }

            if (this.isGrounded) {
                this.velocityY = -this.physics.jumpForce;
                this.isGrounded = false;
                this.jumpsRemaining = Math.max(0, this.physics.maxJumps - 1);
                this.setState("jump", { reset: true });
                if (this.soundManager) {
                    this.soundManager.playJump();
                }
                return true;
            }

            if (this.jumpsRemaining > 0) {
                this.velocityY = -this.physics.doubleJumpForce;
                this.jumpsRemaining -= 1;
                this.isGrounded = false;
                this.setState("jump", { reset: true });
                if (this.soundManager) {
                    this.soundManager.playDoubleJump();
                }
                return true;
            }

            return false;
        }

        triggerAttack(world) {
            if (this.isAttacking || this.isDead) {
                return false;
            }

            this.isAttacking = true;
            this.isShielding = false;
            if (this.isClimbing) {
                this.isClimbing = false;
                this.activeLadder = null;
            }

            if (this.attackMode === "fire" || this.attackMode === "ice") {
                const element = this.attackMode;
                this.activeAttackAnim =
                    element === "fire" ? "magicFire" : "magicIce";
                this.attackTimer = this.physics.magicAttackDuration || 0.36;
                this.setState(this.activeAttackAnim, { reset: true });

                if (this.soundManager) {
                    this.soundManager.playMagicAttack();
                }

                if (world && world.projectileManager) {
                    const dir = this.facing === "right" ? 1 : -1;
                    world.projectileManager.spawnMagic({
                        x: this.x + this.width / 2 + dir * 28,
                        y: this.y + this.height * 0.56,
                        direction: dir,
                        speed: this.physics.magicSpeed || 560,
                        element
                    });
                }
                return true;
            }

            if (this.attackMode === "blade") {
                this.activeAttackAnim = "blade";
                this.attackTimer = this.physics.bladeAttackDuration || 0.36;
                this.setState("blade", { reset: true });

                if (this.soundManager) {
                    this.soundManager.playBladeAttack();
                }

                this._applyMeleeHitbox(world, 98, 2);
                return true;
            }

            // Default: Tanpa Senjata (melee)
            this.activeAttackAnim = "attack";
            this.attackTimer = this.physics.attackDuration || 0.34;
            this.setState("attack", { reset: true });

            if (this.soundManager) {
                this.soundManager.playAttack();
            }

            this._applyMeleeHitbox(world, 74, 1);
            return true;
        }

        _applyMeleeHitbox(world, range, damage) {
            if (!world || !world.enemyManager) {
                return;
            }
            const hitbox = {
                x:
                    this.facing === "right"
                        ? this.x + this.width * 0.4
                        : this.x + this.width * 0.6 - range,
                y: this.y + 8,
                width: range,
                height: this.height - 12
            };
            for (const enemy of world.enemyManager.enemies) {
                if (enemy.intersects(hitbox)) {
                    world.enemyManager.damageEnemy(enemy, damage, this.soundManager);
                }
            }
        }

        applyEnemyContact(enemy) {
            if (this.isDead || this.hurtInvulnTimer > 0) {
                return;
            }

            const pushDir =
                this.x + this.width / 2 < enemy.x + enemy.width / 2 ? -1 : 1;

            if (this.isShielding) {
                this.knockbackVx = pushDir * 220;
                this.knockbackTimer = 0.14;
                this.hurtInvulnTimer = 0.35;
                if (this.soundManager) {
                    this.soundManager.playShieldBlock();
                }
                return;
            }

            this.hp = Math.max(0, this.hp - 1);
            this.isClimbing = false;
            this.activeLadder = null;
            this.isAttacking = false;
            this.knockbackVx = pushDir * 250;
            this.knockbackTimer = 0.22;
            this.hurtInvulnTimer = 1.1;

            if (this.isGrounded) {
                this.velocityY = -240;
                this.isGrounded = false;
            }

            if (this.hp <= 0) {
                this.isDead = true;
                this.setState("dead", { reset: true });
                if (this.soundManager) {
                    this.soundManager.playDefeat();
                }
                return;
            }

            this.hurtAnimTimer = 0.38;
            this.setState("hurt", { reset: true });
            if (this.soundManager) {
                this.soundManager.playHurt();
            }
        }

        update(deltaTime, world, input) {
            const wasGrounded = this.isGrounded;

            if (this.spawnEffectTimer > 0) {
                this.spawnEffectTimer = Math.max(0, this.spawnEffectTimer - deltaTime);
            }

            if (this.isDead) {
                this.velocityY = Math.min(
                    this.velocityY + this.physics.gravity * deltaTime,
                    this.physics.maxFallSpeed
                );
                const prevBottomY = this.y + this.height;
                this.y += this.velocityY * deltaTime;
                if (world) {
                    world.resolveSurfaceCollision(this, prevBottomY);
                    world.clampEntityToBounds(this);
                }
                this.setState("dead");
                this.animator.update(deltaTime);
                return;
            }

            if (this.hurtInvulnTimer > 0) {
                this.hurtInvulnTimer = Math.max(0, this.hurtInvulnTimer - deltaTime);
            }
            if (this.hurtAnimTimer > 0) {
                this.hurtAnimTimer = Math.max(0, this.hurtAnimTimer - deltaTime);
            }
            if (this.knockbackTimer > 0) {
                this.knockbackTimer = Math.max(0, this.knockbackTimer - deltaTime);
            } else {
                this.knockbackVx = 0;
            }

            if (this.isAttacking) {
                this.attackTimer -= deltaTime;
                if (this.attackTimer <= 0) {
                    this.isAttacking = false;
                    this.attackTimer = 0;
                }
            }

            if (input && input.isSwitchAttackModeJustPressed()) {
                this.toggleAttackMode();
            }

            const shieldHeld = Boolean(input && input.isShieldPressed());
            if (!this.isAttacking && !this.isClimbing && shieldHeld) {
                if (!this.isShielding && this.soundManager) {
                    this.soundManager.playShield();
                }
                this.isShielding = true;
            } else {
                this.isShielding = false;
            }

            if (input && input.isAttackJustPressed()) {
                this.triggerAttack(world);
            }

            const moveAxis = input ? input.getHorizontalAxis() : 0;
            const verticalAxis = input ? input.getVerticalAxis() : 0;

            if (moveAxis < 0) {
                this.setFacing("left");
            } else if (moveAxis > 0) {
                this.setFacing("right");
            }

            // Cek interaksi tangga (naik dengan W/↑, turun dengan S/↓)
            if (world && !this.isAttacking) {
                if (!this.isClimbing && verticalAxis !== 0) {
                    const dir = verticalAxis < 0 ? "up" : "down";
                    const ladder = world.findClimbableLadder(this, dir);
                    if (ladder) {
                        this.isClimbing = true;
                        this.activeLadder = ladder;
                        this.velocityY = 0;
                        this.isGrounded = false;
                        this.jumpsRemaining = this.physics.maxJumps;
                    }
                } else if (this.isClimbing && this.activeLadder) {
                    if (!this.activeLadder.canClimb(this, "any")) {
                        this.isClimbing = false;
                        this.activeLadder = null;
                    }
                }
            }

            if (input && input.isJumpJustPressed()) {
                this.tryJump();
            }

            if (this.isClimbing && this.activeLadder) {
                const ladder = this.activeLadder;
                const climbSpeed = this.physics.climbSpeed || 210;

                // Tarik perlahan ke tengah tangga dan tetap izinkan geser kiri/kanan ringan
                const targetCenterX = ladder.getCenterX() - this.width / 2;
                this.x += (targetCenterX - this.x) * Math.min(1, deltaTime * 10);
                this.x += moveAxis * (this.physics.moveSpeed * 0.45) * deltaTime;
                this.y += verticalAxis * climbSpeed * deltaTime;
                this.velocityY = 0;

                if (verticalAxis !== 0 && this.soundManager) {
                    this.climbSoundTimer -= deltaTime;
                    if (this.climbSoundTimer <= 0) {
                        this.soundManager.playClimbStep();
                        this.climbSoundTimer = 0.22;
                    }
                }

                // Sampai puncak tangga -> mendarat di platform / pulau EXIT
                if (this.y + this.height <= ladder.topY + 2 && verticalAxis < 0) {
                    this.y = ladder.topY - this.height;
                    this.isClimbing = false;
                    this.activeLadder = null;
                    this.isGrounded = true;
                    this.jumpsRemaining = this.physics.maxJumps;
                } else if (
                    this.y + this.height >= ladder.bottomY &&
                    verticalAxis > 0
                ) {
                    this.y = ladder.bottomY - this.height;
                    this.isClimbing = false;
                    this.activeLadder = null;
                    this.isGrounded = true;
                    this.jumpsRemaining = this.physics.maxJumps;
                }

                if (world) {
                    world.clampEntityToBounds(this);
                }
            } else {
                const speedMultiplier = this.isShielding
                    ? this.physics.shieldMoveMultiplier || 0.45
                    : 1;
                this.velocityX =
                    moveAxis * this.physics.moveSpeed * speedMultiplier +
                    this.knockbackVx;

                this.velocityY = Math.min(
                    this.velocityY + this.physics.gravity * deltaTime,
                    this.physics.maxFallSpeed
                );

                const prevBottomY = this.y + this.height;
                this.x += this.velocityX * deltaTime;
                this.y += this.velocityY * deltaTime;

                if (world) {
                    const collision = world.resolveSurfaceCollision(this, prevBottomY);

                    if (collision.grounded) {
                        if (!wasGrounded && this.soundManager) {
                            this.soundManager.playLand();
                        }
                        this.isGrounded = true;
                        this.jumpsRemaining = this.physics.maxJumps;
                    } else {
                        this.isGrounded = false;
                        if (this.jumpsRemaining >= this.physics.maxJumps) {
                            this.jumpsRemaining = Math.max(0, this.physics.maxJumps - 1);
                        }
                    }

                    if (this.y < world.bounds.top) {
                        this.y = world.bounds.top;
                        if (this.velocityY < 0) {
                            this.velocityY = 0;
                        }
                    }

                    world.clampEntityToBounds(this);
                    const atLeftEdge = this.x <= world.bounds.left && moveAxis < 0;
                    const atRightEdge =
                        this.x >= world.bounds.right - this.width && moveAxis > 0;
                    if (atLeftEdge || atRightEdge) {
                        this.velocityX = 0;
                    }
                }
            }

            if (this.hurtAnimTimer > 0) {
                this.setState("hurt");
            } else if (this.isAttacking) {
                this.setState(this.activeAttackAnim);
            } else if (this.isShielding) {
                this.setState("shield");
            } else if (this.isClimbing) {
                this.setState("climb");
                if (verticalAxis !== 0) {
                    this.climbAnimTimer += deltaTime * 11;
                    this.animator.update(deltaTime);
                }
            } else if (!this.isGrounded) {
                this.setState("jump");
            } else if (Math.abs(moveAxis) > 0 && Math.abs(this.velocityX) > 0) {
                this.setState("walk");
            } else {
                this.setState("idle");
            }

            if (!this.isClimbing) {
                this.animator.update(deltaTime);
            }

            if (this.state === "walk" && this.isGrounded && this.soundManager) {
                const current = this.animator.getCurrentFrame();
                if (
                    current &&
                    (current.frameIndex === 0 || current.frameIndex === 2) &&
                    current.frameIndex !== this._lastFootstepFrame
                ) {
                    this._lastFootstepFrame = current.frameIndex;
                    this.soundManager.playFootstep();
                } else if (
                    current &&
                    current.frameIndex !== 0 &&
                    current.frameIndex !== 2
                ) {
                    this._lastFootstepFrame = -1;
                }
            }

            if (this.state === "idle") {
                this.idleTimer += deltaTime;
            }
        }

        render(ctx) {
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

            let drawHeight = this.displayHeight;
            if (this.state === "idle" && this.config.idleBreathing) {
                const { amplitude, speed } = this.config.idleBreathing;
                const breath = Math.sin(this.idleTimer * speed);
                drawHeight = this.displayHeight * (1 + breath * amplitude);
            }

            const drawWidth = drawHeight * aspectRatio;
            const centerX = this.x + this.width / 2;
            const bottomY = this.y + this.height;

            // Jika sedang efek teleport spawn baru (Neon Penguin Knight Teleport Sequence)
            if (this.spawnEffectTimer > 0) {
                const progress = 1 - this.spawnEffectTimer / this.spawnEffectDuration;
                if (this._renderTeleportSequence(ctx, centerX, bottomY, progress)) {
                    return;
                }
            }

            ctx.save();

            if (this.isShielding) {
                const shieldCenterY = bottomY - this.displayHeight * 0.48;
                const shieldRadius = this.displayHeight * 0.62;
                const shieldGrad = ctx.createRadialGradient(
                    centerX,
                    shieldCenterY,
                    shieldRadius * 0.35,
                    centerX,
                    shieldCenterY,
                    shieldRadius
                );
                shieldGrad.addColorStop(0, "rgba(56, 189, 248, 0.05)");
                shieldGrad.addColorStop(0.75, "rgba(56, 189, 248, 0.28)");
                shieldGrad.addColorStop(1, "rgba(186, 230, 253, 0.55)");

                ctx.fillStyle = shieldGrad;
                ctx.strokeStyle = "rgba(186, 230, 253, 0.85)";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(centerX, shieldCenterY, shieldRadius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }

            if (
                this.isAttacking &&
                (this.attackMode === "melee" || this.attackMode === "blade")
            ) {
                const dir = this.facing === "right" ? 1 : -1;
                const slashX = centerX + dir * (this.attackMode === "blade" ? 36 : 28);
                const slashY = bottomY - this.displayHeight * 0.45;
                ctx.strokeStyle =
                    this.attackMode === "blade"
                        ? "rgba(56, 189, 248, 0.85)"
                        : "rgba(186, 230, 253, 0.7)";
                ctx.lineWidth = this.attackMode === "blade" ? 5 : 4;
                ctx.beginPath();
                ctx.arc(
                    slashX,
                    slashY,
                    this.attackMode === "blade" ? 36 : 28,
                    dir > 0 ? -0.95 : Math.PI - 0.95,
                    dir > 0 ? 0.95 : Math.PI + 0.95
                );
                ctx.stroke();
            }

            ctx.translate(centerX, bottomY);

            if (this.state === "climb") {
                const swayAngle = Math.sin(this.climbAnimTimer) * 0.085;
                const stepLift = Math.abs(Math.cos(this.climbAnimTimer)) * 3;
                ctx.translate(0, -stepLift);
                ctx.rotate(swayAngle);
            }

            // Berkedip ringan selama invulnerability setelah terkena musuh
            if (
                !this.isDead &&
                this.hurtInvulnTimer > 0 &&
                Math.floor(this.hurtInvulnTimer * 16) % 2 === 0
            ) {
                ctx.globalAlpha = 0.55;
            }

            if (this.facing !== sourceFacing) {
                ctx.scale(-1, 1);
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
        }

        _renderTeleportSequence(ctx, centerX, bottomY, progress) {
            const teleportImg = this.assetLoader
                ? this.assetLoader.getImage("playerTeleport")
                : null;
            const spawnFrames = this.config.spawnFrames || [];
            const imgW = teleportImg
                ? teleportImg.naturalWidth || teleportImg.width
                : 0;

            if (!teleportImg || imgW === 0 || spawnFrames.length === 0) {
                return false;
            }

            const idx = Math.min(
                spawnFrames.length - 1,
                Math.floor(progress * spawnFrames.length)
            );
            const tf = spawnFrames[idx];
            const effectHeight = this.displayHeight * 1.18;
            const effectWidth = effectHeight * (tf.w / tf.h);

            ctx.save();
            ctx.translate(centerX, bottomY);
            if (this.facing === "left") {
                ctx.scale(-1, 1);
            }
            ctx.drawImage(
                teleportImg,
                tf.x,
                tf.y,
                tf.w,
                tf.h,
                -effectWidth / 2,
                -effectHeight + 4,
                effectWidth,
                effectHeight
            );
            ctx.restore();
            return true;
        }
    }

    WebForest.Player = Player;
})(window);
