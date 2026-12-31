/**
 * Dirt Town - Procedural Web Audio API Sound Engine (HTML5 / JavaScript)
 * Zero external MP3/WAV files required. Synthesizes all heavy machinery,
 * terrain, physics, environment, and UI sound effects in real time.
 *
 * Usage:
 *   const sfx = new DirtTownAudioEngine();
 *   // Call on first user click/keypress to unlock browser audio:
 *   sfx.init();
 *   // Trigger one-shot sounds:
 *   sfx.play('payout');
 *   sfx.play('explosion');
 *   // Control continuous loops:
 *   sfx.startEngine('dozer');
 *   sfx.updateEngine('dozer', { rpm: 0.7, load: 0.5, speed: 0.4, reversing: false });
 */

export class DirtTownAudioEngine {
  timers = new Set();
  voices = new Set();
  cooldown = new Map();
  later(fn, t) {
    let key = setTimeout(() => {
      this.timers.delete(key);
      fn();
    }, t);
    this.timers.add(key);
  }
  voice(node) {
    if (this.voices.size >= 16) return false;
    this.voices.add(node);
    node.onended = () => {
      this.voices.delete(node);
      node.disconnect();
    };
    return true;
  }
  silence() {
    for (const k in this.loops) this.stopEngine(k);
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    for (const n of this.voices)
      try {
        n.stop();
      } catch {}
    this.voices.clear();
    this.cooldown.clear();
  }
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.loops = {};
    this.initialized = false;
  }

  init(shared, bus) {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = shared || new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.7;
    this.masterGain.connect(bus || this.ctx.destination);

    // Pre-generate 3 seconds of white noise buffer for earth, hydraulics, explosions, water
    const bufferSize = this.ctx.sampleRate * 3;
    this.noiseBuffer = this.ctx.createBuffer(
      1,
      bufferSize,
      this.ctx.sampleRate,
    );
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.initialized = true;
  }

  setMasterVolume(val) {
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        Math.max(0, Math.min(1, val)),
        this.ctx.currentTime,
        0.05,
      );
    }
  }

  // =========================================================================
  // 1. CONTINUOUS LOOPS (Engines, Hydraulics, Reverse Beeper, Processing)
  // =========================================================================

  startEngine(machineId = "heavy_diesel", type = "diesel", unit = 0) {
    if (!this.initialized) this.init();
    if (this.loops[machineId]) return;

    const now = this.ctx.currentTime;
    const groupGain = this.ctx.createGain();
    groupGain.gain.setValueAtTime(0.01, now);
    groupGain.gain.exponentialRampToValueAtTime(0.28, now + 0.4);
    groupGain.connect(this.engineBus || this.masterGain);

    // Primary combustion oscillator
    const osc1 = this.ctx.createOscillator();
    osc1.type = type === "dirtbike" ? "sawtooth" : "sawtooth";
    const baseFreq = [34, 29, 32, 41, 27, 36, 49, 44][unit];
    const harmonics = [
      [1, 0.33, 0.17, 0.6, 0.18, 0.35],
      [1, 0.88, 0.7, 0.26, 0.54, 0.29],
      [1, 0.22, 0.82, 0.65, 0.23, 0.32],
      [1, 0.46, 0.18, 0.16, 0.61, 0.12],
      [1, 0.66, 0.2, 0.21, 0.09, 0.08],
      [1, 0.38, 0.74, 0.33, 0.15, 0.07],
      [1, 0.31, 0.1, 0.6, 0.1, 0.2],
      [1, 0.41, 0.62, 0.13, 0.48, 0.11],
    ][unit];
    osc1.setPeriodicWave(
      this.ctx.createPeriodicWave(
        new Float32Array(7),
        new Float32Array([0, ...harmonics]),
      ),
    );
    osc1.frequency.setValueAtTime(baseFreq, now);

    // Sub-harmonic rumble oscillator
    const osc2 = this.ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(baseFreq * 0.5, now);

    // Low-pass muffler filter
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(type === "dirtbike" ? 320 : 140, now);
    filter.Q.value = 3.5;

    // Turbo / exhaust air noise layer
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const turboFilter = this.ctx.createBiquadFilter();
    turboFilter.type = "bandpass";
    turboFilter.frequency.setValueAtTime(1200, now);
    turboFilter.Q.value = 6.0;
    const turboGain = this.ctx.createGain();
    turboGain.gain.setValueAtTime(0.005, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(groupGain);

    noise.connect(turboFilter);
    turboFilter.connect(turboGain);
    turboGain.connect(groupGain);

    osc1.start(now);
    osc2.start(now);
    noise.start(now);

    this.loops[machineId] = {
      type,
      baseFreq,
      osc1,
      osc2,
      filter,
      noise,
      turboFilter,
      turboGain,
      groupGain,
      beepTimer: null,
    };
  }

  updateEngine(machineId, { rpm = 0.2, load = 0.0, reversing = false } = {}) {
    const loop = this.loops[machineId];
    if (!loop) return;

    const now = this.ctx.currentTime;
    const clampedRpm = Math.max(0, Math.min(1, rpm));
    const clampedLoad = Math.max(0, Math.min(1, load));

    const pitchMult =
      loop.type === "dirtbike" ? 1 + clampedRpm * 3.2 : 1 + clampedRpm * 1.85;
    const targetFreq = loop.baseFreq * pitchMult * (this.pitch || 1);

    loop.osc1.frequency.setTargetAtTime(targetFreq, now, 0.08);
    loop.osc2.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.08);

    const cutoff =
      (loop.type === "dirtbike" ? 280 : 120) +
      clampedRpm * 420 +
      clampedLoad * 240;
    loop.filter.frequency.setTargetAtTime(cutoff, now, 0.08);

    // Turbo whistle increases with RPM & load
    loop.turboFilter.frequency.setTargetAtTime(
      1100 + clampedRpm * 2400,
      now,
      0.1,
    );
    loop.turboGain.gain.setTargetAtTime(
      0.002 + clampedRpm * clampedLoad * 0.08,
      now,
      0.1,
    );

    // Reverse warning beeper
    if (reversing && !loop.beepTimer) {
      this._triggerReverseBeep();
      loop.beepTimer = setInterval(() => this._triggerReverseBeep(), 750);
    } else if (!reversing && loop.beepTimer) {
      clearInterval(loop.beepTimer);
      loop.beepTimer = null;
    }
  }

  stopEngine(machineId) {
    const loop = this.loops[machineId];
    if (!loop) return;
    const now = this.ctx.currentTime;
    if (loop.beepTimer) clearInterval(loop.beepTimer);
    loop.groupGain.gain.setTargetAtTime(0.0001, now, 0.15);
    for (const node of [loop.osc1, loop.osc2, loop.noise]) node.stop(now + 0.3);
    delete this.loops[machineId];
  }

  _triggerReverseBeep() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1150, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.setValueAtTime(0.12, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.masterGain);
    if (!this.voice(osc)) return;
    osc.start(now);
    osc.stop(now + 0.32);
  }

  // =========================================================================
  // 2. ONE-SHOT SOUND EFFECTS (Terrain, Hydraulics, Destruction, UI)
  // =========================================================================

  play(soundName, intensity = 1.0) {
    if (!this.initialized) this.init();
    if (this.ctx.currentTime < (this.cooldown.get(soundName) || 0)) return;
    this.cooldown.set(
      soundName,
      this.ctx.currentTime + (soundName === "track_clank" ? 0.06 : 0.18),
    );
    const vol = Math.max(0.05, Math.min(1.5, intensity));

    switch (soundName) {
      // --- Hydraulics & Vehicle Mechanics ---
      case "hydraulic_hiss":
        this._noiseBurst({
          duration: 0.55,
          filterType: "bandpass",
          startFreq: 3200,
          endFreq: 2100,
          q: 4,
          gain: 0.22 * vol,
        });
        break;
      case "attachment_lock":
        this._metalClank(180, 0.28, 0.4 * vol);
        this.later(() => this._metalClank(310, 0.22, 0.35 * vol), 90);
        break;
      case "air_brake":
        this._noiseBurst({
          duration: 0.35,
          filterType: "highpass",
          startFreq: 2600,
          endFreq: 1800,
          q: 2,
          gain: 0.28 * vol,
        });
        break;
      case "track_clank":
        this._metalClank(140 + Math.random() * 60, 0.14, 0.2 * vol);
        break;

      // --- Earthmoving, Dirt, Mud & Aggregate ---
      case "dirt_scoop":
      case "blade_scrape":
        this._noiseBurst({
          duration: 0.65,
          filterType: "lowpass",
          startFreq: 420,
          endFreq: 220,
          q: 1.5,
          gain: 0.38 * vol,
        });
        break;
      case "mud_squelch":
        this._noiseBurst({
          duration: 0.4,
          filterType: "bandpass",
          startFreq: 250,
          endFreq: 750,
          q: 7,
          gain: 0.32 * vol,
        });
        break;
      case "roller_thud":
        this._toneSweep({
          type: "sine",
          startFreq: 95,
          endFreq: 36,
          duration: 0.25,
          gain: 0.45 * vol,
        });
        break;
      case "gravel_dump":
        for (let i = 0; i < 6; i++) {
          this.later(() => {
            this._noiseBurst({
              duration: 0.25,
              filterType: "bandpass",
              startFreq: 900 + Math.random() * 900,
              endFreq: 500,
              q: 2.5,
              gain: (0.22 - i * 0.02) * vol,
            });
          }, i * 85);
        }
        break;
      case "boulder_clang":
        this._metalClank(115, 0.45, 0.55 * vol);
        this._noiseBurst({
          duration: 0.3,
          filterType: "lowpass",
          startFreq: 600,
          endFreq: 180,
          q: 1,
          gain: 0.3 * vol,
        });
        break;

      // --- Rock Breaking, Drilling & Processing ---
      case "hydraulic_breaker":
        this._metalClank(240, 0.12, 0.45 * vol);
        this._noiseBurst({
          duration: 0.11,
          filterType: "bandpass",
          startFreq: 1400,
          endFreq: 600,
          q: 2,
          gain: 0.35 * vol,
        });
        break;
      case "rock_drill":
        this._toneSweep({
          type: "sawtooth",
          startFreq: 165,
          endFreq: 190,
          duration: 0.4,
          gain: 0.22 * vol,
        });
        this._noiseBurst({
          duration: 0.4,
          filterType: "bandpass",
          startFreq: 2200,
          endFreq: 2500,
          q: 5,
          gain: 0.18 * vol,
        });
        break;
      case "crusher_crunch":
        this._noiseBurst({
          duration: 0.45,
          filterType: "lowpass",
          startFreq: 750,
          endFreq: 160,
          q: 3,
          gain: 0.42 * vol,
        });
        this._metalClank(95, 0.3, 0.3 * vol);
        break;

      // --- Explosives & Forestry ---
      case "blast_beep":
        this._toneSweep({
          type: "square",
          startFreq: 1800,
          endFreq: 1800,
          duration: 0.12,
          gain: 0.18 * vol,
        });
        break;
      case "explosion":
        this._toneSweep({
          type: "sine",
          startFreq: 130,
          endFreq: 22,
          duration: 1.4,
          gain: 0.85 * vol,
        });
        this._noiseBurst({
          duration: 1.8,
          filterType: "lowpass",
          startFreq: 950,
          endFreq: 90,
          q: 1.2,
          gain: 0.75 * vol,
        });
        break;
      case "tree_fall":
        this._noiseBurst({
          duration: 0.35,
          filterType: "bandpass",
          startFreq: 600,
          endFreq: 250,
          q: 4,
          gain: 0.3 * vol,
        });
        this.later(() => {
          this._toneSweep({
            type: "sine",
            startFreq: 85,
            endFreq: 28,
            duration: 0.45,
            gain: 0.55 * vol,
          });
          this._noiseBurst({
            duration: 0.5,
            filterType: "lowpass",
            startFreq: 500,
            endFreq: 120,
            q: 1,
            gain: 0.4 * vol,
          });
        }, 320);
        break;

      // --- Water, Player & Cab ---
      case "water_splash":
        this._noiseBurst({
          duration: 0.7,
          filterType: "bandpass",
          startFreq: 1100,
          endFreq: 350,
          q: 1.8,
          gain: 0.4 * vol,
        });
        break;
      case "wiper_squeak":
        this._toneSweep({
          type: "sine",
          startFreq: 1900,
          endFreq: 2650,
          duration: 0.18,
          gain: 0.08 * vol,
        });
        break;
      case "footstep_dirt":
        this._noiseBurst({
          duration: 0.12,
          filterType: "lowpass",
          startFreq: 500,
          endFreq: 180,
          q: 1.5,
          gain: 0.2 * vol,
        });
        break;
      case "footstep_metal":
        this._metalClank(380, 0.12, 0.22 * vol);
        break;
      case "tow_chain":
        for (let i = 0; i < 4; i++) {
          this.later(
            () => this._metalClank(620 + Math.random() * 350, 0.1, 0.22 * vol),
            i * 55,
          );
        }
        break;
      case "coffee_sip":
        this._noiseBurst({
          duration: 0.3,
          filterType: "bandpass",
          startFreq: 800,
          endFreq: 1900,
          q: 5,
          gain: 0.16 * vol,
        });
        break;

      // --- UI, Economy & Achievements ---
      case "payout":
        this._toneSweep({
          type: "triangle",
          startFreq: 987.77,
          endFreq: 987.77,
          duration: 0.1,
          gain: 0.3 * vol,
        });
        this.later(() => {
          this._toneSweep({
            type: "triangle",
            startFreq: 1318.51,
            endFreq: 1318.51,
            duration: 0.32,
            gain: 0.32 * vol,
          });
        }, 90);
        break;
      case "shop_buy":
        this._toneSweep({
          type: "sine",
          startFreq: 523.25,
          endFreq: 659.25,
          duration: 0.18,
          gain: 0.28 * vol,
        });
        break;
      case "grade_stick":
        this._toneSweep({
          type: "sine",
          startFreq: 180,
          endFreq: 65,
          duration: 0.16,
          gain: 0.38 * vol,
        });
        break;
      case "achievement":
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          this.later(() => {
            this._toneSweep({
              type: "triangle",
              startFreq: freq,
              endFreq: freq,
              duration: 0.28,
              gain: 0.26 * vol,
            });
          }, idx * 110);
        });
        break;
    }
  }

  // =========================================================================
  // 3. INTERNAL SYNTHESIS HELPERS
  // =========================================================================

  _noiseBurst({ duration, filterType, startFreq, endFreq, q, gain }) {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      now + duration,
    );
    filter.Q.value = q;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    if (!this.voice(src)) return;
    src.start(now, Math.random() * 1.5, duration);
  }

  _toneSweep({ type, startFreq, endFreq, duration, gain }) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(15, endFreq),
      now + duration,
    );

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(env);
    env.connect(this.masterGain);

    if (!this.voice(osc)) return;
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _metalClank(baseFreq, duration, gain) {
    const ratios = [1.0, 1.48, 2.13, 2.89];
    ratios.forEach((r, idx) => {
      this._toneSweep({
        type: idx % 2 === 0 ? "square" : "triangle",
        startFreq: baseFreq * r,
        endFreq: baseFreq * r * 0.92,
        duration: duration * (1 - idx * 0.15),
        gain: (gain / ratios.length) * 1.2,
      });
    });
  }
}
