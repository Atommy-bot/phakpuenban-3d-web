// Rich procedural Web Audio synthesizer for boardgame tactile feel
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.85;
  }

  setVolume(v01) {
    this.volume = Math.max(0, Math.min(1, Number(v01)));
  }

  ensureContext() {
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

  playTone(freq, duration = 0.12, type = 'sine', volume = 0.14, delay = 0, freqEnd = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * this.volume), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoiseBurst(duration = 0.04, volume = 0.12, filterFreq = 1800, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, volume * this.volume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  playButtonClick() {
    this.playTone(540, 0.055, 'triangle', 0.1, 0, 420);
  }

  playStartGame() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => this.playTone(n, 0.2, 'triangle', 0.13, i * 0.075));
  }

  playPlaceTile() {
    this.playNoiseBurst(0.03, 0.14, 1200, 0);
    this.playTone(250, 0.075, 'triangle', 0.16, 0, 190);
    this.playTone(420, 0.06, 'sine', 0.08, 0.025);
  }

  playRotateTile() {
    this.playTone(460, 0.06, 'sine', 0.09, 0, 620);
  }

  playUndoTile() {
    this.playTone(360, 0.08, 'triangle', 0.1, 0, 220);
  }

  playError() {
    this.playTone(190, 0.13, 'sawtooth', 0.085);
    this.playTone(145, 0.16, 'sawtooth', 0.08, 0.08);
  }

  // Realistic dice rattle & cup toss
  playDiceThrow() {
    this.playNoiseBurst(0.045, 0.15, 2200, 0);
    this.playNoiseBurst(0.04, 0.13, 2600, 0.05);
    this.playNoiseBurst(0.05, 0.16, 1900, 0.1);
    this.playTone(320, 0.06, 'triangle', 0.1, 0, 520);
  }

  // Tactile woody/ivory die clack on board
  playDiceBounce(intensity = 1, bounceCount = 0) {
    const vol = Math.min(0.22, Math.max(0.04, 0.15 * intensity));
    const pitch = 210 + Math.min(bounceCount, 5) * 32 + Math.random() * 65;
    this.playNoiseBurst(0.032, vol * 1.15, 1900 + Math.random() * 700, 0);
    this.playTone(pitch, 0.055, 'triangle', vol, 0, pitch * 0.72);
  }

  playDiceResult() {
    this.playTone(587.33, 0.11, 'sine', 0.12, 0);
    this.playTone(880, 0.18, 'triangle', 0.13, 0.07);
  }

  playTargetHighlight() {
    this.playTone(660, 0.14, 'sine', 0.11, 0, 740);
    this.playTone(990, 0.18, 'sine', 0.08, 0.06);
  }

  playHop(stepIndex = 0) {
    const base = 340 + (stepIndex % 6) * 28;
    this.playTone(base, 0.11, 'sine', 0.13, 0, base * 1.55);
  }

  playCardDraw() {
    this.playNoiseBurst(0.06, 0.1, 3200, 0);
    this.playTone(520, 0.08, 'sine', 0.08, 0.01, 740);
  }

  playCardSelect() {
    this.playTone(620, 0.07, 'triangle', 0.1, 0, 820);
  }

  playAilmentAlert() {
    this.playTone(440, 0.16, 'triangle', 0.14, 0, 390);
    this.playTone(349.23, 0.18, 'triangle', 0.15, 0.12, 311);
    this.playTone(261.63, 0.28, 'sawtooth', 0.08, 0.24);
  }

  playGood() {
    this.playTone(523.25, 0.14, 'sine', 0.13, 0);
    this.playTone(659.25, 0.14, 'sine', 0.13, 0.08);
    this.playTone(783.99, 0.24, 'sine', 0.15, 0.16);
  }

  playBad() {
    this.playTone(330, 0.16, 'triangle', 0.14, 0);
    this.playTone(247, 0.24, 'triangle', 0.14, 0.11);
  }

  playCure() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this.playTone(n, 0.22, 'sine', 0.13, i * 0.065));
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
    const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6, 0.75];
    notes.forEach((n, idx) => this.playTone(n, 0.3, 'triangle', 0.15, times[idx]));
  }
}

export const soundFX = new SoundFX();
