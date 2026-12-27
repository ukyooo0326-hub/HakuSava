// 効果音。すべて Web Audio API で合成する
HK.Sound = class {
  constructor(cfg, muted) { this.cfg = cfg; this.muted = muted; this.ctx = null; }

  // ブラウザの制限で、最初の操作の中から呼ぶ必要がある。鳴らせるようになったら解決する
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return Promise.resolve();
        this.ctx = new AC();
        this.out = this.ctx.createGain();
        this.out.gain.value = this.muted ? 0 : this.cfg.audio.volume;
        this.out.connect(this.ctx.destination);
        const n = this.ctx.sampleRate / 2;
        this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state !== 'running') return this.ctx.resume().catch(() => {});
    } catch (e) { this.ctx = null; }
    return Promise.resolve();
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : this.cfg.audio.volume, this.ctx.currentTime, 0.01);
  }

  env(vol, dur, delay, pan) {
    const t = this.ctx.currentTime + delay, g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner(); p.pan.value = pan;
      g.connect(p); p.connect(this.out);
    } else g.connect(this.out);
    return [g, t];
  }

  tone(type, f0, f1, dur, vol, delay = 0, pan = 0) {
    const [g, t] = this.env(vol, dur, delay, pan), o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + 0.02);
  }

  noise(freq, dur, vol, delay = 0) {
    const [g, t] = this.env(vol, dur, delay, 0), s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
    s.connect(f); f.connect(g); s.start(t); s.stop(t + dur + 0.02);
  }

  play(e) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    switch (e.type) {
      case 'step': this.noise(e.foot ? 1500 : 1150, 0.05, 0.35); break;
      case 'jump': this.tone('square', 300, 720, 0.16, 0.13); break;
      case 'land': this.noise(420, 0.09, 0.7); this.tone('sine', 170, 80, 0.09, 0.35); break;
      case 'honk':
        for (const d of [0, 0.17]) for (const f of [415, 523])
          this.tone('sawtooth', f, f * 0.99, d ? 0.26 : 0.12, 0.06 + 0.1 * e.near, d, e.pan);
        break;
      case 'near': {
        const f = 660 * Math.pow(2, Math.min(e.combo - 1, 12) / 6);
        this.tone('triangle', f, f, 0.12, 0.35); this.tone('triangle', f * 1.5, f * 1.5, 0.25, 0.35, 0.08);
        break;
      }
      case 'crack': this.noise(700 + Math.random() * 500, 0.07, 0.4); break;
      case 'fade': this.tone('sine', 1180, 1170, 0.06, 0.13); this.tone('sine', 1180, 1170, 0.06, 0.13, 0.15); break;
      case 'safe': [523, 659, 880].forEach((f, i) => this.tone('square', f, f, 0.1, 0.13, i * 0.07)); break;
      case 'safeStep': this.tone('square', 440, 400, 0.08, 0.13); break;
      case 'saved': this.tone('triangle', 784, 784, 0.1, 0.35); this.tone('triangle', 1047, 1047, 0.22, 0.35, 0.09); break;
      case 'bigJump': this.tone('square', 220, 1100, 0.9, 0.14); this.tone('triangle', 330, 1650, 0.9, 0.2); break;
      case 'home': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { const d = [0, .13, .26, .39, .6, .73][i]; this.tone('triangle', f, f, i === 5 ? 0.7 : 0.16, 0.35, d); this.tone('square', f / 2, f / 2, 0.14, 0.07, d); }); break;
      case 'star': this.tone('triangle', 880 * Math.pow(1.2, e.i), 880 * Math.pow(1.2, e.i), 0.3, 0.35); break;
      case 'chime': // キーンコーンカーンコーン
        [440, 349, 392, 262, 0, 262, 392, 440, 349].forEach((f, i) => { if (f) { this.tone('sine', f * 2, f * 2, 1.3, 0.16, i * 0.42); this.tone('sine', f * 4, f * 4, 0.6, 0.04, i * 0.42); } });
        break;
      case 'rumble': this.noise(120, 0.48, 1.6); this.noise(160, 0.48, 1.6, 0.45); this.noise(200, 0.48, 1.6, 0.9); this.noise(260, 0.48, 1.4, 1.35); this.tone('sawtooth', 48, 78, 2, 0.16); break;
      case 'gasp': this.tone('square', 520, 1300, 0.12, 0.14); this.tone('triangle', 1300, 1100, 0.2, 0.2, 0.1); break;
      case 'logo': [392, 523, 659, 1047].forEach((f, i) => { this.tone('square', f, f, i === 3 ? 0.5 : 0.1, 0.1, i * 0.09); this.tone('triangle', f, f, i === 3 ? 0.6 : 0.12, 0.3, i * 0.09); }); break;
      case 'zone': [659, 784, 988, 1319].forEach((f, i) => this.tone('triangle', f, f, 0.18, 0.22, i * 0.08)); break;
      case 'slip': this.tone('triangle', 880, 640, 0.07, 0.16); break;
      case 'fail':
        if (e.reason === 'dark') { this.tone('sine', 220, 55, 0.9, 0.5); this.tone('sine', 233, 58, 0.9, 0.4); }
        else if (e.reason === 'car') { this.noise(900, 0.25, 0.9); this.tone('square', 240, 60, 0.3, 0.2); }
        else { this.noise(2600, 0.4, 0.6); this.tone('square', 620, 150, 0.35, 0.14); }
        this.tone('triangle', 392, 392, 0.2, 0.2, 0.5); this.tone('triangle', 311, 294, 0.45, 0.2, 0.72);
    }
  }
};
