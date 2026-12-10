(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    const PREVENT_DEFAULT_CODES = new Set([
        "Space",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown"
    ]);

    /**
     * Mengelola input keyboard untuk kontrol gerak, lompat, attack, shield,
     * suara, dan shortcut level secara responsif.
     */
    class InputHandler {
        constructor({ onUserGesture } = {}) {
            this._keysDown = new Set();
            this._keysJustPressed = new Set();
            this._onUserGesture =
                typeof onUserGesture === "function" ? onUserGesture : null;

            this._onKeyDown = this._handleKeyDown.bind(this);
            this._onKeyUp = this._handleKeyUp.bind(this);
            this._onPointerDown = () => {
                if (this._onUserGesture) {
                    this._onUserGesture();
                }
            };
            this._onReset = this.reset.bind(this);
            this._onVisibilityChange = () => {
                if (document.hidden) {
                    this.reset();
                }
            };

            global.addEventListener("keydown", this._onKeyDown);
            global.addEventListener("keyup", this._onKeyUp);
            global.addEventListener("pointerdown", this._onPointerDown);
            global.addEventListener("blur", this._onReset);
            document.addEventListener("visibilitychange", this._onVisibilityChange);
        }

        _normalizeCode(event) {
            if (event.code) {
                return event.code;
            }
            const k = (event.key || "").toLowerCase();
            if (k === " ") return "Space";
            if (k === "a") return "KeyA";
            if (k === "d") return "KeyD";
            if (k === "w") return "KeyW";
            if (k === "s") return "KeyS";
            if (k === "j") return "KeyJ";
            if (k === "f") return "KeyF";
            if (k === "k") return "KeyK";
            if (k === "q") return "KeyQ";
            if (k === "m") return "KeyM";
            if (k === "r") return "KeyR";
            if (k === "1") return "Digit1";
            if (k === "2") return "Digit2";
            if (k === "3") return "Digit3";
            return event.key || "";
        }

        _isEditableTarget(target) {
            if (!target) {
                return false;
            }
            const tag = target.tagName;
            return (
                tag === "INPUT" ||
                tag === "TEXTAREA" ||
                tag === "SELECT" ||
                Boolean(target.isContentEditable)
            );
        }

        _handleKeyDown(event) {
            if (this._isEditableTarget(event.target)) {
                return;
            }

            if (this._onUserGesture) {
                this._onUserGesture();
            }

            const code = this._normalizeCode(event);
            if (PREVENT_DEFAULT_CODES.has(code)) {
                event.preventDefault();
            }

            if (!event.repeat && !this._keysDown.has(code)) {
                this._keysJustPressed.add(code);
            }
            this._keysDown.add(code);
        }

        _handleKeyUp(event) {
            const code = this._normalizeCode(event);
            this._keysDown.delete(code);
        }

        isDown(code) {
            return this._keysDown.has(code);
        }

        wasJustPressed(code) {
            return this._keysJustPressed.has(code);
        }

        isLeftPressed() {
            return this.isDown("KeyA") || this.isDown("ArrowLeft");
        }

        isRightPressed() {
            return this.isDown("KeyD") || this.isDown("ArrowRight");
        }

        getHorizontalAxis() {
            const left = this.isLeftPressed() ? 1 : 0;
            const right = this.isRightPressed() ? 1 : 0;
            return right - left;
        }

        isUpPressed() {
            return this.isDown("KeyW") || this.isDown("ArrowUp");
        }

        isDownPressed() {
            return this.isDown("KeyS") || this.isDown("ArrowDown");
        }

        getVerticalAxis() {
            const up = this.isUpPressed() ? 1 : 0;
            const down = this.isDownPressed() ? 1 : 0;
            return down - up;
        }

        isConfirmJustPressed() {
            return this.wasJustPressed("Enter") || this.wasJustPressed("Space");
        }

        isJumpJustPressed() {
            return this.wasJustPressed("Space");
        }

        isAttackJustPressed() {
            return this.wasJustPressed("KeyJ") || this.wasJustPressed("KeyF");
        }

        isSwitchAttackModeJustPressed() {
            return this.wasJustPressed("KeyQ");
        }

        isShieldPressed() {
            return (
                this.isDown("KeyK") ||
                this.isDown("ShiftLeft") ||
                this.isDown("ShiftRight")
            );
        }

        isShieldJustPressed() {
            return (
                this.wasJustPressed("KeyK") ||
                this.wasJustPressed("ShiftLeft") ||
                this.wasJustPressed("ShiftRight")
            );
        }

        isMuteJustPressed() {
            return this.wasJustPressed("KeyM");
        }

        isRestartJustPressed() {
            return this.wasJustPressed("KeyR");
        }

        getLevelShortcutIndex() {
            if (this.wasJustPressed("Digit1")) return 0;
            if (this.wasJustPressed("Digit2")) return 1;
            if (this.wasJustPressed("Digit3")) return 2;
            return null;
        }

        endFrame() {
            this._keysJustPressed.clear();
        }

        reset() {
            this._keysDown.clear();
            this._keysJustPressed.clear();
        }

        destroy() {
            global.removeEventListener("keydown", this._onKeyDown);
            global.removeEventListener("keyup", this._onKeyUp);
            global.removeEventListener("pointerdown", this._onPointerDown);
            global.removeEventListener("blur", this._onReset);
            document.removeEventListener("visibilitychange", this._onVisibilityChange);
            this.reset();
        }
    }

    WebForest.InputHandler = InputHandler;
})(window);
