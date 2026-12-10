(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    /**
     * Sistem efek suara prosedural menggunakan Web Audio API.
     * Tidak membutuhkan file audio eksternal sehingga bebas error 404.
     */
    class SoundManager {
        constructor() {
            this.AudioContextCtor =
                global.AudioContext || global.webkitAudioContext || null;
            this.ctx = null;
            this.isMuted = false;
            this._noiseBuffer = null;
        }

        unlock() {
            if (!this.AudioContextCtor) {
                return false;
            }
            if (!this.ctx) {
                try {
                    this.ctx = new this.AudioContextCtor();
                } catch (_err) {
                    return false;
                }
            }
            if (this.ctx && this.ctx.state === "suspended") {
                this.ctx.resume().catch(() => {});
            }
            return Boolean(this.ctx);
        }

        toggleMute() {
            this.isMuted = !this.isMuted;
            return this.isMuted;
        }

        setMuted(muted) {
            this.isMuted = Boolean(muted);
        }

        _canPlay() {
            if (this.isMuted) {
                return false;
            }
            return this.unlock() && this.ctx.state === "running";
        }

        _getNoiseBuffer() {
            if (!this.ctx) {
                return null;
            }
            if (this._noiseBuffer) {
                return this._noiseBuffer;
            }
            const length = Math.floor(this.ctx.sampleRate * 0.25);
            const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < length; i += 1) {
                data[i] = Math.random() * 2 - 1;
            }
            this._noiseBuffer = buffer;
            return buffer;
        }

        _playTone({
            type = "sine",
            freqStart = 440,
            freqEnd = 440,
            duration = 0.12,
            volume = 0.15,
            delay = 0
        }) {
            if (!this._canPlay()) {
                return;
            }
            const now = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(
                    Math.max(20, freqEnd),
                    now + duration
                );
            }

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(volume, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        }

        _playFilteredNoise({
            filterFreq = 1200,
            filterType = "bandpass",
            duration = 0.08,
            volume = 0.1,
            delay = 0
        }) {
            if (!this._canPlay()) {
                return;
            }
            const buffer = this._getNoiseBuffer();
            if (!buffer) {
                return;
            }

            const now = this.ctx.currentTime + delay;
            const src = this.ctx.createBufferSource();
            src.buffer = buffer;

            const filter = this.ctx.createBiquadFilter();
            filter.type = filterType;
            filter.frequency.setValueAtTime(filterFreq, now);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(volume, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(now);
            src.stop(now + duration + 0.02);
        }

        /** Suara langkah kaki di salju saat animasi berjalan. */
        playFootstep() {
            this._playFilteredNoise({
                filterFreq: 1100,
                filterType: "bandpass",
                duration: 0.06,
                volume: 0.08
            });
            this._playTone({
                type: "triangle",
                freqStart: 135,
                freqEnd: 75,
                duration: 0.05,
                volume: 0.06
            });
        }

        /** Suara lompatan pertama. */
        playJump() {
            this._playTone({
                type: "sine",
                freqStart: 250,
                freqEnd: 520,
                duration: 0.14,
                volume: 0.14
            });
        }

        /** Suara double jump (lebih tinggi dan berkilau). */
        playDoubleJump() {
            this._playTone({
                type: "triangle",
                freqStart: 390,
                freqEnd: 760,
                duration: 0.14,
                volume: 0.14
            });
            this._playTone({
                type: "sine",
                freqStart: 580,
                freqEnd: 880,
                duration: 0.11,
                volume: 0.09,
                delay: 0.04
            });
        }

        /** Suara mendarat di tanah/platform. */
        playLand() {
            this._playFilteredNoise({
                filterFreq: 700,
                filterType: "lowpass",
                duration: 0.07,
                volume: 0.09
            });
            this._playTone({
                type: "sine",
                freqStart: 140,
                freqEnd: 55,
                duration: 0.08,
                volume: 0.1
            });
        }

        /** Suara serangan (attack). */
        playAttack() {
            this._playFilteredNoise({
                filterFreq: 1800,
                filterType: "bandpass",
                duration: 0.12,
                volume: 0.16
            });
            this._playTone({
                type: "sawtooth",
                freqStart: 320,
                freqEnd: 110,
                duration: 0.12,
                volume: 0.12
            });
        }

        /** Suara mengaktifkan pertahanan (shield). */
        playShield() {
            this._playTone({
                type: "triangle",
                freqStart: 420,
                freqEnd: 620,
                duration: 0.13,
                volume: 0.12
            });
            this._playTone({
                type: "sine",
                freqStart: 780,
                freqEnd: 920,
                duration: 0.16,
                volume: 0.08,
                delay: 0.03
            });
        }

        /** Suara mengambil koin. */
        playCoin() {
            this._playTone({
                type: "sine",
                freqStart: 987.77,
                freqEnd: 987.77,
                duration: 0.07,
                volume: 0.14
            });
            this._playTone({
                type: "sine",
                freqStart: 1318.51,
                freqEnd: 1318.51,
                duration: 0.16,
                volume: 0.14,
                delay: 0.06
            });
        }

        /** Suara memasuki pintu keluar / spawn level baru. */
        playPortal() {
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((freq, idx) => {
                this._playTone({
                    type: "triangle",
                    freqStart: freq,
                    freqEnd: freq,
                    duration: 0.18,
                    volume: 0.12,
                    delay: idx * 0.06
                });
            });
        }

        /** Suara serangan sihir (Ice / Fire Magic). */
        playMagicAttack() {
            this._playTone({
                type: "sine",
                freqStart: 620,
                freqEnd: 1180,
                duration: 0.16,
                volume: 0.13
            });
            this._playTone({
                type: "triangle",
                freqStart: 420,
                freqEnd: 240,
                duration: 0.2,
                volume: 0.11,
                delay: 0.04
            });
            this._playFilteredNoise({
                filterFreq: 2400,
                filterType: "bandpass",
                duration: 0.14,
                volume: 0.1,
                delay: 0.02
            });
        }

        /** Suara ganti mode serangan (Fisik <-> Sihir). */
        playModeSwitch() {
            this._playTone({
                type: "sine",
                freqStart: 540,
                freqEnd: 810,
                duration: 0.09,
                volume: 0.1
            });
        }

        /** Suara musuh terkena serangan. */
        playEnemyHit() {
            this._playTone({
                type: "square",
                freqStart: 240,
                freqEnd: 95,
                duration: 0.1,
                volume: 0.12
            });
        }

        /** Suara musuh dikalahkan. */
        playEnemyDefeat() {
            this._playTone({
                type: "triangle",
                freqStart: 360,
                freqEnd: 110,
                duration: 0.22,
                volume: 0.14
            });
            this._playTone({
                type: "sine",
                freqStart: 520,
                freqEnd: 780,
                duration: 0.14,
                volume: 0.1,
                delay: 0.08
            });
        }

        /** Suara serangan musuh tertahan oleh shield. */
        playShieldBlock() {
            this._playTone({
                type: "triangle",
                freqStart: 880,
                freqEnd: 620,
                duration: 0.12,
                volume: 0.14
            });
        }

        /** Suara player terkena dorongan/damage musuh. */
        playHurt() {
            this._playTone({
                type: "sawtooth",
                freqStart: 220,
                freqEnd: 85,
                duration: 0.16,
                volume: 0.13
            });
        }

        /** Suara serangan pedang/tombak (blade slash). */
        playBladeAttack() {
            this._playFilteredNoise({
                filterFreq: 3200,
                filterType: "highpass",
                duration: 0.12,
                volume: 0.14
            });
            this._playTone({
                type: "triangle",
                freqStart: 680,
                freqEnd: 220,
                duration: 0.11,
                volume: 0.13
            });
        }

        /** Suara memanjat anak tangga. */
        playClimbStep() {
            this._playTone({
                type: "triangle",
                freqStart: 280,
                freqEnd: 210,
                duration: 0.05,
                volume: 0.07
            });
        }

        /** Suara pintu keluar masih terkunci. */
        playLocked() {
            this._playTone({
                type: "square",
                freqStart: 170,
                freqEnd: 130,
                duration: 0.1,
                volume: 0.09
            });
        }

        /** Suara saat player kehabisan nyawa. */
        playDefeat() {
            const notes = [392, 349.23, 311.13, 261.63];
            notes.forEach((freq, idx) => {
                this._playTone({
                    type: "sawtooth",
                    freqStart: freq,
                    freqEnd: freq * 0.92,
                    duration: 0.2,
                    volume: 0.1,
                    delay: idx * 0.12
                });
            });
        }
    }

    WebForest.SoundManager = SoundManager;
})(window);
