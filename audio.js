/* Lull 2.1 — Soundscape engine
   Procedural audio only. Starts after an explicit user gesture; no microphone or remote audio. */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.nodes = [];
    this.droneGain = null;
    this.noiseGain = null;
    this.heartbeatTimer = null;
    this.textureTimer = null;
    this.stage = 'normal';
    this.level = 0.24;
    this.lastCueAt = 0;
  }

  async enable() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error('Web Audio API is not supported');
      if (!this.ctx || this.ctx.state === 'closed') this.createGraph(AudioCtx);
      if (this.ctx.state !== 'running') await this.ctx.resume();
      if (this.ctx.state !== 'running') throw new Error(`AudioContext state: ${this.ctx.state}`);
      this.enabled = true;
      this.applyLevel();
      this.startHeartbeatLoop();
      this.startTextureLoop();
      this.confirmTone();
      return true;
    } catch (error) {
      console.warn('[Lull audio] Unable to start audio:', error);
      this.enabled = false;
      return false;
    }
  }

  createGraph(AudioCtx) {
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.72;
    this.master.connect(this.ctx.destination);

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.25;
    this.master.disconnect();
    this.master.connect(compressor);
    compressor.connect(this.ctx.destination);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 360;
    filter.Q.value = 0.65;
    filter.connect(this.master);
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0001;
    this.droneGain.connect(filter);

    [55, 55.7, 82.4].forEach((frequency, index) => {
      const osc = this.ctx.createOscillator();
      osc.type = index === 2 ? 'triangle' : 'sine';
      osc.frequency.value = frequency;
      osc.connect(this.droneGain);
      osc.start();
      this.nodes.push(osc);
    });

    const length = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.94 + white * 0.06;
      data[i] = previous * 0.8;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 480;
    noiseFilter.Q.value = 0.45;
    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.0001;
    noise.connect(noiseFilter);
    noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    noise.start();
    this.nodes.push(noise);
  }

  setStage(stage) {
    if (stage === this.stage) return;
    const previous = this.stage;
    this.stage = stage;
    const levels = { normal: 0.20, uneasy: 0.34, watched: 0.56, final: 0.72 };
    this.level = levels[stage] ?? 0.20;
    this.applyLevel();
    this.startHeartbeatLoop();
    if (this.enabled && previous !== stage) this.transitionCue(stage);
  }

  setIntensity(value) {
    this.level = Math.max(0, Math.min(1, value));
    this.applyLevel();
  }

  applyLevel() {
    if (!this.ctx || !this.droneGain || !this.noiseGain) return;
    const now = this.ctx.currentTime;
    const target = this.enabled ? this.level : 0.0001;
    this.droneGain.gain.setTargetAtTime(this.enabled ? 0.004 + target * 0.035 : 0.0001, now, 1.4);
    this.noiseGain.gain.setTargetAtTime(this.enabled ? 0.001 + target * 0.009 : 0.0001, now, 1.8);
  }

  tone({ frequency = 440, endFrequency = frequency, duration = 0.35, volume = 0.06, type = 'sine', pan = 0 } = {}) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, frequency), t);
    if (endFrequency !== frequency) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + Math.min(0.045, duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner);
      panner.connect(this.master);
    } else gain.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  confirmTone() {
    this.tone({ frequency: 660, endFrequency: 495, duration: 0.38, volume: 0.075 });
  }

  transitionCue(stage) {
    if (stage === 'uneasy') {
      this.tone({ frequency: 310, endFrequency: 270, duration: 0.7, volume: 0.025, pan: -0.25 });
    } else if (stage === 'watched') {
      this.tone({ frequency: 185, endFrequency: 145, duration: 1.0, volume: 0.045, type: 'triangle', pan: 0.3 });
      this.knock(0.95, -0.35);
    } else if (stage === 'final') {
      this.tone({ frequency: 92, endFrequency: 48, duration: 1.5, volume: 0.085, type: 'sine' });
    }
  }

  knock(delay = 0, pan = 0) {
    if (!this.enabled || !this.ctx) return;
    window.setTimeout(() => {
      this.tone({ frequency: 125, endFrequency: 58, duration: 0.16, volume: 0.075, type: 'triangle', pan });
    }, delay * 1000);
  }

  cue(name) {
    if (!this.enabled) return;
    const now = Date.now();
    if (now - this.lastCueAt < 260) return;
    this.lastCueAt = now;
    switch (name) {
      case 'archive':
        this.tone({ frequency: 740, endFrequency: 360, duration: 0.65, volume: 0.055, type: 'triangle', pan: -0.2 });
        this.knock(0.82, 0.45);
        break;
      case 'leave':
        this.tone({ frequency: 420, endFrequency: 170, duration: 0.85, volume: 0.05 });
        break;
      case 'stay':
        this.knock(0.1, -0.6);
        this.knock(0.62, 0.6);
        break;
      case 'reveal':
        this.tone({ frequency: 68, endFrequency: 34, duration: 1.25, volume: 0.12, type: 'sine' });
        break;
      case 'dismiss':
        this.tone({ frequency: 260, endFrequency: 120, duration: 0.45, volume: 0.045 });
        break;
    }
  }

  pulse() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [0, 0.2].forEach((offset, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(index ? 78 : 66, t + offset);
      osc.frequency.exponentialRampToValueAtTime(index ? 43 : 38, t + offset + 0.22);
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(index ? 0.052 : 0.068, t + offset + 0.035);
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
      const delay = this.stage === 'final' ? 3100 + Math.random() * 1400 : 4800 + Math.random() * 2600;
      this.heartbeatTimer = setTimeout(schedule, delay);
    };
    this.heartbeatTimer = setTimeout(schedule, 1900);
  }

  startTextureLoop() {
    if (this.textureTimer) clearTimeout(this.textureTimer);
    const schedule = () => {
      if (!this.enabled) return;
      if (this.stage === 'watched' && Math.random() < 0.22) this.knock(0, Math.random() < 0.5 ? -0.7 : 0.7);
      if (this.stage === 'final' && Math.random() < 0.3) this.tone({ frequency: 520, endFrequency: 470, duration: 0.22, volume: 0.018, pan: Math.random() < 0.5 ? -0.8 : 0.8 });
      this.textureTimer = setTimeout(schedule, 8500 + Math.random() * 9000);
    };
    this.textureTimer = setTimeout(schedule, 7000);
  }

  async disable() {
    this.enabled = false;
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    if (this.textureTimer) clearTimeout(this.textureTimer);
    this.heartbeatTimer = this.textureTimer = null;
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
    this.droneGain = this.noiseGain = this.master = null;
  }
}
