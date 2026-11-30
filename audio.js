/* Lull 2.0 — mobile-friendly Web Audio engine.
   Audio starts only after an explicit user gesture. No microphone or remote audio. */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.nodes = [];
    this.droneGain = null;
    this.noiseGain = null;
    this.level = 0.22;
    this.heartbeatTimer = null;
    this.stage = 'normal';
  }

  async enable() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.72;
        this.master.connect(this.ctx.destination);
        this.buildAmbience();
      }
      if (this.ctx.state !== 'running') await this.ctx.resume();
      if (this.ctx.state !== 'running') return false;
      this.enabled = true;
      this.applyLevel();
      this.startHeartbeatLoop();
      this.confirmTone();
      return true;
    } catch (error) {
      console.warn('[Lull audio] Unable to start audio:', error);
      this.enabled = false;
      return false;
    }
  }

  buildAmbience() {
    const ctx = this.ctx;
    // A quiet, audible mid-low tonal bed; phone speakers reproduce this better than sub-bass.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 360;
    filter.Q.value = 0.7;
    filter.connect(this.master);
    const drone = ctx.createGain();
    drone.gain.value = 0.0001;
    drone.connect(filter);
    [108, 109.4, 162].forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      osc.type = index === 2 ? 'triangle' : 'sine';
      osc.frequency.value = frequency;
      osc.connect(drone);
      osc.start();
      this.nodes.push(osc);
    });
    this.droneGain = drone;

    // Soft filtered noise gives the room a little air without requiring an audio asset.
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.32;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 520;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.0001;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.master);
    noise.start();
    this.nodes.push(noise);
    this.noiseGain = noiseGain;
  }

  setStage(stage) {
    this.stage = stage;
    const levels = { normal: 0.22, uneasy: 0.36, watched: 0.62, final: 0.82 };
    this.level = levels[stage] ?? 0.22;
    this.applyLevel();
    this.startHeartbeatLoop();
  }

  setIntensity(value) {
    this.level = Math.max(0, Math.min(1, value));
    this.applyLevel();
  }

  applyLevel() {
    if (!this.ctx || !this.droneGain || !this.noiseGain) return;
    const now = this.ctx.currentTime;
    const audible = this.enabled;
    const level = audible ? this.level : 0;
    this.droneGain.gain.setTargetAtTime(0.002 + level * 0.018, now, 1.1);
    this.noiseGain.gain.setTargetAtTime(0.0005 + level * 0.004, now, 1.4);
    if (!audible) {
      this.droneGain.gain.setTargetAtTime(0.0001, now, 0.15);
      this.noiseGain.gain.setTargetAtTime(0.0001, now, 0.15);
    }
  }

  confirmTone() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(390, t + 0.16);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.035, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  pulse() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    // Two soft thumps; deliberately not an extreme-volume jump scare.
    [0, 0.19].forEach((offset, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(index ? 82 : 68, t + offset);
      osc.frequency.exponentialRampToValueAtTime(index ? 48 : 42, t + offset + 0.2);
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(index ? 0.026 : 0.042, t + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.3);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.32);
    });
  }

  startHeartbeatLoop() {
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    this.heartbeatTimer = null;
    if (!this.enabled || !['watched', 'final'].includes(this.stage)) return;
    const schedule = () => {
      if (!this.enabled || !['watched', 'final'].includes(this.stage)) return;
      this.pulse();
      const delay = this.stage === 'final' ? 4300 + Math.random() * 1700 : 6500 + Math.random() * 3500;
      this.heartbeatTimer = setTimeout(schedule, delay);
    };
    this.heartbeatTimer = setTimeout(schedule, 2200);
  }

  async disable() {
    this.enabled = false;
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    this.heartbeatTimer = null;
    this.applyLevel();
    if (this.ctx && this.ctx.state === 'running') {
      try { await this.ctx.suspend(); } catch (_) {}
    }
  }

  async close() {
    await this.disable();
    this.nodes.forEach(node => { try { node.stop(); } catch (_) {} });
    this.nodes = [];
    if (this.ctx) {
      try { await this.ctx.close(); } catch (_) {}
      this.ctx = null;
    }
    this.droneGain = null;
    this.noiseGain = null;
    this.master = null;
  }
}
