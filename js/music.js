// Procedural Lo-fi + Thai Sueng (ซึง) Pentatonic Background Music
// Adapted from Bank848/phakpuenban-game (music.js) for seamless WebAudio integration
export const BPM = 72;
const BEAT = 60 / BPM;
const S16 = BEAT / 4;
const SWING = S16 * 0.32;
const BAR = BEAT * 4;

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

const A = [
  [41, [57, 60, 64, 67]],
  [40, [55, 59, 62, 64]],
  [38, [53, 57, 60, 64]],
  [36, [52, 55, 59, 62]],
];
const B = [
  [45, [55, 60, 64, 67]],
  [38, [53, 57, 60, 64]],
  [43, [53, 57, 60, 62]],
  [36, [52, 55, 59, 64]],
];
const C = [
  [41, [57, 60, 64, 67]],
  [43, [55, 59, 62, 64]],
  [40, [55, 59, 62, 67]],
  [45, [55, 60, 64, 67]],
];
const FORM = [A, A, B, A, C, B, A, B];

const PHRASES = [
  [[0, 76], [3, 74], [6, 72], [8, 69], [14, 67], [16, 69], [22, 72], [24, 74]],
  [[2, 67], [4, 69], [6, 72], [10, 74], [12, 76], [16, 74], [20, 72], [24, 69]],
  [[0, 79], [4, 76], [6, 74], [10, 72], [18, 74], [22, 69], [24, 72]],
  [[4, 72], [6, 74], [8, 76], [14, 79], [16, 76], [20, 74], [22, 72], [28, 67]],
];
const TUNE = [0, -1, 1, -1, 2, 0, -1, 3, 1, -1, 2, 3, -1, 0, 1, -1];

class LofiSynth {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.plucks = {};
    this.out = ctx.createBiquadFilter();
    this.out.type = 'lowpass';
    this.out.frequency.value = 3400;
    this.out.connect(out);

    // Warm vinyl wow detune
    this.wow = ctx.createGain();
    this.wow.gain.value = 5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.37;
    lfo.connect(this.wow);
    lfo.start();

    this.noise = this.makeBuffer(1, () => Math.random() * 2 - 1);
    this.dust = this.makeBuffer(
      6,
      () => (Math.random() < 0.00016 ? (Math.random() * 2 - 1) * 0.8 : 0) + (Math.random() * 2 - 1) * 0.006
    );
    this.dustGain = ctx.createGain();
    this.dustGain.gain.value = 0.2;
    const dust = ctx.createBufferSource();
    dust.buffer = this.dust;
    dust.loop = true;
    dust.connect(this.dustGain).connect(this.out);
    dust.start();
  }

  makeBuffer(sec, fn) {
    const b = this.ctx.createBuffer(1, Math.floor(sec * this.ctx.sampleRate), this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = fn(i);
    return b;
  }

  env(t, vol, attack, len) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(this.out);
    return g;
  }

  osc(type, f, t, len, to) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    this.wow.connect(o.detune);
    o.connect(to);
    o.start(t);
    o.stop(t + len);
    o.onended = () => {
      try { this.wow.disconnect(o.detune); } catch {}
    };
    return o;
  }

  keys(m, t, len, vol) {
    const g = this.env(t, vol, 0.02, len);
    this.osc('sine', hz(m), t, len, g);
    this.osc('triangle', hz(m) * 1.003, t, len, g);
    this.osc('sine', hz(m) * 4, t, 0.5, this.env(t, vol * 0.12, 0.004, 0.5));
  }

  pluck(m, t, vol) {
    const rate = this.ctx.sampleRate;
    if (!this.plucks[m]) {
      const n = Math.round(rate / hz(m));
      const ring = Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < n; i++) ring[i] = (ring[i] + ring[(i + 1) % n]) / 2;
      }
      const top = Math.max(...ring.map(Math.abs)) || 1;
      let p = 0;
      this.plucks[m] = this.makeBuffer(1.5, (i) => {
        const v = ring[p];
        const q = (p + 1) % n;
        ring[p] = (ring[p] + ring[q]) * 0.4975;
        p = q;
        return (v / top) * Math.min(1, (rate * 1.5 - i) / 2000);
      });
    }
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    s.buffer = this.plucks[m];
    g.gain.value = vol;
    s.connect(g).connect(this.out);
    s.start(t);
  }

  hit(type, f, t, len, vol) {
    const s = this.ctx.createBufferSource();
    const q = this.ctx.createBiquadFilter();
    s.buffer = this.noise;
    q.type = type;
    q.frequency.value = f;
    s.connect(q).connect(this.env(t, vol, 0.002, len));
    s.start(t, Math.random() * 0.6, len);
  }

  kick(t, vol) {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.1);
    o.connect(this.env(t, vol, 0.004, 0.28));
    o.start(t);
    o.stop(t + 0.3);
  }

  bar(n, t0, level) {
    const at = (s) => t0 + s * S16 + (s % 2 ? SWING : 0) + Math.random() * 0.008;
    const [bass, chord] = FORM[(n >> 2) % FORM.length][n % 4];
    chord.forEach((m, i) => this.keys(m, at(0) + i * 0.018, BAR * 0.95, 0.055));
    if (n % 2 && level) {
      chord.slice(1).forEach((m, i) => this.keys(m, at(10) + i * 0.012, BEAT * 1.4, 0.032));
    }

    const low = (s, m, len) => {
      const g = this.env(at(s), 0.16, 0.02, len);
      this.osc('sine', hz(m), at(s), len, g);
      this.osc('triangle', hz(m) * 2, at(s), len, this.env(at(s), 0.032, 0.02, len));
    };
    low(0, bass, BEAT * 1.7);
    if (level) low(n % 2 ? 7 : 10, bass + (n % 4 === 3 ? 7 : 0), BEAT);

    if (level && n % 16) {
      [0, n % 2 ? 7 : 10].forEach((s) => this.kick(at(s), 0.28));
      [4, 12].forEach((s) => this.hit('bandpass', 1700, at(s) + 0.012, 0.16, 0.13));
      for (let s = 0; s < 16; s += level > 1 ? 1 : 2) {
        this.hit('highpass', 6500, at(s), 0.045, s % 4 ? 0.025 : 0.045);
      }
    }

    const phrase = TUNE[(n >> 1) % TUNE.length];
    if (phrase >= 0 && (level || (n >> 1) % 4 === 0)) {
      PHRASES[phrase].forEach(([s, m]) => {
        if ((s >> 4) === n % 2) {
          this.pluck(m, at(s & 15), 0.11 + Math.random() * 0.025);
        }
      });
    }
  }
}

class MusicController {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.synth = null;
    this.timer = null;
    this.barIndex = 0;
    this.nextBarTime = 0;
    this.level = 0; // 0 = menu chill, 1 = gameplay, 2 = near goal
    this.enabled = true;
    this.started = false;
  }

  ensureStart() {
    if (!this.enabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(this.ctx.destination);
      this.synth = new LofiSynth(this.ctx, this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.started) {
      this.started = true;
      this.nextBarTime = this.ctx.currentTime + 0.12;
      this.tick();
      this.timer = setInterval(() => this.tick(), 300);
    }
  }

  tick() {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    while (this.nextBarTime < this.ctx.currentTime + BAR * 0.8) {
      this.synth.bar(this.barIndex++, this.nextBarTime, this.level);
      this.nextBarTime += BAR;
    }
  }

  setLevel(level) {
    this.level = Math.max(0, Math.min(2, level));
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.42 : 0.0001, this.ctx.currentTime, 0.08);
    }
    if (this.enabled) {
      this.ensureStart();
    }
    return this.enabled;
  }
}

export const musicPlayer = new MusicController();
