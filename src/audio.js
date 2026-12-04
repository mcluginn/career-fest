class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.latheOsc = null;
    this.latheGain = null;
  }

  ensureContext() {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.02);
    } catch {
      // Ignore audio unlock errors
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopLatheBuzz();
    }
  }

  playTone(freq, duration = 0.09, type = 'sine', volume = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    } catch {
      // Ignore
    }
  }

  playClick() {
    this.playTone(620, 0.06, 'triangle', 0.07);
  }

  playGearSnap() {
    this.playTone(320, 0.05, 'square', 0.06);
    this.playTone(540, 0.07, 'triangle', 0.06, 0.04);
  }

  playSuccess() {
    this.playTone(523.25, 0.12, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.09, 0.09);
    this.playTone(783.99, 0.14, 'triangle', 0.09, 0.18);
    this.playTone(1046.5, 0.25, 'sine', 0.1, 0.28);
  }

  playCompleteFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.18, 'triangle', 0.1, idx * 0.09);
    });
  }

  playBattleChiptune() {
    const seq = [440, 554, 659, 880, 659, 784, 987, 880];
    seq.forEach((n, idx) => {
      this.playTone(n, 0.09, 'square', 0.05, idx * 0.08);
    });
  }

  setLatheBuzz(active) {
    if (this.muted || !active) {
      this.stopLatheBuzz();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.latheOsc) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 115;
      gain.gain.value = 0.025;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.latheOsc = osc;
      this.latheGain = gain;
    } catch {
      // Ignore
    }
  }

  stopLatheBuzz() {
    try {
      if (this.latheOsc) {
        this.latheOsc.stop();
        this.latheOsc.disconnect();
      }
      if (this.latheGain) {
        this.latheGain.disconnect();
      }
    } catch {
      // Ignore
    }
    this.latheOsc = null;
    this.latheGain = null;
  }
}

export const sound = new SoundManager();
