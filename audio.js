/* Lull 2.0 — audible, mobile-friendly Web Audio engine.
   Audio is created only after an explicit user gesture. No microphone or remote audio. */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.nodes = [];
    this.droneGain = null;
    this.noiseGain = null;
    this.level = 0.24;
    this.heartbeatTimer = null;
    this.stage = 'normal';
  }

  async enable() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error('Web Audio API is not supported');
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.82;
        this.master.connect(this.ctx.destination);
        this.buildAmbience();
      }
      // Call enable directly from the user's click handler so resume() is gesture-initiated.
      if (this.ctx.state !== 'running') await this.ctx.resume();
      if (this.ctx.state !== 'running') throw new Error(`AudioContext state: ${this.ctx.state}`);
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
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;
    filter.connect(this.master);
    const drone = ctx.createGain();
    drone.gain.value = 0.0001;
    drone.connect(filter);
    [110, 111.3, 165].forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      osc.type = index === 2 ? 'triangle' : 'sine';
      osc.frequency.value = frequency;
      osc.connect(drone);
      osc.start();
      this.nodes.push(osc);
    });
    this.droneGain = drone;

    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.24;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 650;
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
    const levels = { normal: 0.24, uneasy: 0.42, watched: 0.68, final: 0.88 };
    this.level = levels[stage] ?? 0.24;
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
    if (!this.enabled) {
      this.droneGain.gain.setTargetAtTime(0.0001, now, 0.12);
      this.noiseGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    // Deliberately stronger than the first build: audible on ordinary phone speakers,
    // while remaining a soft ambience rather than a sudden loud effect.
    this.droneGain.gain.setTargetAtTime(0.008 + this.level * 0.045, now, 0.8);
    this.noiseGain.gain.setTargetAtTime(0.002 + this.level * 0.014, now, 1.0);
  }

  confirmTone() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(495, t + 0.22);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.105, t + 0.035);
    gain.gain.setValueAtTime(0.105, t + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.44);
  }

  pulse() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [0, 0.19].forEach((offset, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(index ? 86 : 72, t + offset);
      osc.frequency.exponentialRampToValueAtTime(index ? 52 : 46, t + offset + 0.2);
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(index ? 0.065 : 0.085, t + offset + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.34);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.36);
    });
  }

  startHeartbeatLoop() {
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    this.heartbeatTimer = null;
    if (!this.enabled || !['watched', 'final'].includes(this.stage)) return;
    const schedule = () => {
      if (!this.enabled || !['watched', 'final'].includes(this.stage)) return;
      this.pulse();
      const delay = this.stage === 'final' ? 3600 + Math.random() * 1300 : 5200 + Math.random() * 2200;
      this.heartbeatTimer = setTimeout(schedule, delay);
    };
    this.heartbeatTimer = setTimeout(schedule, 1500);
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
    if (this.ctx) { try { await this.ctx.close(); } catch (_) {} this.ctx = null; }
    this.droneGain = null;
    this.noiseGain = null;
    this.master = null;
  }
}
