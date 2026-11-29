// ============================================================================
// WEB AUDIO API SYNTHESIZER - KHÔNG PHỤ THUỘC FILE ÂM THANH NGOÀI
// ============================================================================

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, duration, type = 'sine', volume = 0.14, delay = 0, freqEnd = null) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this._tone(680, 0.05, 'triangle', 0.08, 0, 520);
  }

  diceRoll() {
    for (let i = 0; i < 6; i++) {
      const f = 220 + Math.random() * 260;
      this._tone(f, 0.045, 'square', 0.06, i * 0.055, f * 0.7);
    }
  }

  stepHop(stepIdx = 0) {
    const base = 420 + (stepIdx % 6) * 35;
    this._tone(base, 0.08, 'sine', 0.11, 0, base * 1.25);
  }

  buySuccess() {
    this._tone(523.25, 0.12, 'triangle', 0.14, 0);
    this._tone(659.25, 0.12, 'triangle', 0.14, 0.09);
    this._tone(783.99, 0.22, 'triangle', 0.16, 0.18);
  }

  buildHouse() {
    this._tone(330, 0.08, 'square', 0.09, 0);
    this._tone(440, 0.08, 'square', 0.09, 0.08);
    this._tone(660, 0.16, 'triangle', 0.14, 0.16);
  }

  receiveMoney() {
    this._tone(880, 0.1, 'sine', 0.12, 0);
    this._tone(1174.66, 0.18, 'sine', 0.14, 0.08);
  }

  payMoney() {
    this._tone(360, 0.11, 'sawtooth', 0.08, 0, 260);
    this._tone(240, 0.16, 'sawtooth', 0.08, 0.1, 180);
  }

  cardShuffle() {
    for (let i = 0; i < 7; i++) {
      this._tone(320 + i * 35, 0.04, 'triangle', 0.07, i * 0.11, 240);
    }
  }

  cardFlip() {
    this._tone(480, 0.07, 'sine', 0.1, 0, 760);
    this._tone(760, 0.12, 'triangle', 0.1, 0.06, 620);
  }

  auctionBid() {
    this._tone(587.33, 0.09, 'triangle', 0.13, 0);
    this._tone(880, 0.12, 'triangle', 0.13, 0.07);
  }

  jailAlarm() {
    this._tone(420, 0.18, 'sawtooth', 0.1, 0, 220);
    this._tone(340, 0.24, 'sawtooth', 0.1, 0.2, 160);
  }

  bankrupt() {
    this._tone(300, 0.2, 'sawtooth', 0.12, 0, 220);
    this._tone(220, 0.25, 'sawtooth', 0.12, 0.2, 150);
    this._tone(150, 0.45, 'sawtooth', 0.12, 0.42, 90);
  }

  winFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, idx === 3 ? 0.45 : 0.14, 'triangle', 0.16, idx * 0.12);
    });
  }
}

export const sound = new SoundManager();
