// BGM。楽譜はすべてオリジナルで、Web Audio API で演奏する。
// 1行 = 1小節、[コード, メロディ]。メロディは8分音符8つで、「-」は伸ばす、「.」は休み
HK.SONGS = {
  // 通学路・住宅街：リコーダーの行進曲
  walk: { bpm: 126, lead: 'recorder', style: 'march', bars: [
    ['C', 'G4 . C5 . E5 . C5 .'], ['C', 'E5 D5 C5 D5 E5 - . .'], ['F', 'F5 . A5 . F5 . C5 .'], ['C', 'E5 D5 E5 F5 E5 - . .'],
    ['Am', 'E5 . A5 . E5 . C5 .'], ['Dm', 'D5 E5 F5 E5 D5 - A4 -'], ['G', 'B4 . D5 . G5 . F5 .'], ['C', 'E5 - D5 - C5 - . .'],
    ['F', 'A5 - - G5 F5 . A5 .'], ['C', 'G5 - - E5 G5 - . .'], ['F', 'A5 - - G5 F5 . A5 .'], ['C', 'G5 - E5 - C5 - . .'],
    ['Am', 'C5 D5 E5 . A5 . G5 .'], ['F', 'F5 G5 A5 . F5 . D5 .'], ['G', 'G5 . F5 . D5 . B4 .'], ['C', 'C5 - G5 - C6 - . .'],
  ] },
  // 商店街：はねるリズムのチンドン風
  shop: { bpm: 138, swing: 0.3, lead: 'clarinet', style: 'chindon', bars: [
    ['G', 'D5 . D5 E5 D5 B4 G4 .'], ['G', 'B4 . B4 D5 B4 - . .'], ['C', 'E5 . E5 G5 E5 D5 C5 .'], ['G', 'D5 B4 D5 E5 D5 - . .'],
    ['Em', 'G5 . G5 E5 G5 . E5 .'], ['Am', 'E5 D5 C5 A4 C5 - . .'], ['D', 'D5 . A4 . D5 E5 F#5 .'], ['G', 'G5 - G5 . G5 - . .'],
    ['C', 'G5 - E5 G5 A5 - G5 -'], ['G', 'G5 E5 D5 B4 D5 - . .'], ['Am', 'E5 - C5 E5 A5 - G5 E5'], ['D', 'F#5 E5 D5 E5 F#5 - . .'],
    ['C', 'G5 . G5 A5 G5 E5 C5 .'], ['G', 'D5 . D5 E5 D5 B4 G4 .'], ['D', 'A4 B4 D5 . F#5 . A5 .'], ['G', 'G5 - D5 - G5 - . .'],
  ] },
  // 橋の上・海の上：スチールドラムのカリプソ
  sea: { bpm: 122, lead: 'steel', style: 'calypso', bars: [
    ['F', 'C5 - . F5 - . A5 -'], ['F', 'A5 - . G5 - . F5 -'], ['Bb', 'D5 - . F5 - . Bb5 -'], ['F', 'A5 - . G5 F5 - . .'],
    ['Dm', 'A5 - . F5 - . D5 -'], ['Gm', 'Bb5 - . G5 - . D5 -'], ['C', 'E5 - . G5 - . C6 -'], ['F', 'A5 - - - F5 - . .'],
    ['Bb', 'D5 F5 Bb5 . A5 . G5 .'], ['C', 'G5 . E5 . C5 . E5 .'], ['Am', 'C5 E5 A5 . G5 . E5 .'], ['Dm', 'F5 . D5 . A4 - . .'],
    ['Bb', 'D5 F5 Bb5 . D6 . Bb5 .'], ['C', 'C6 . G5 . E5 . G5 .'], ['F', 'A5 - . C6 - . A5 -'], ['F', 'F5 - - - . . . .'],
  ] },
  // 家の近く：もうすぐ家だ、の駆け足
  home: { bpm: 148, lead: 'trumpet', style: 'run', bars: [
    ['D', 'F#5 . F#5 G5 A5 . F#5 .'], ['A', 'E5 . E5 F#5 E5 - C#5 -'], ['Bm', 'D5 . D5 E5 F#5 . D5 .'], ['G', 'B4 . D5 . G5 - . .'],
    ['D', 'F#5 . A5 . D6 . A5 .'], ['G', 'B5 A5 G5 . B5 . G5 .'], ['A', 'A5 G5 F#5 E5 A5 . C#5 .'], ['D', 'D5 - F#5 - D5 - . .'],
    ['G', 'B5 - - A5 G5 . D5 .'], ['A', 'C#6 - - B5 A5 . E5 .'], ['F#m', 'A5 - - F#5 C#5 . F#5 .'], ['Bm', 'D6 - - C#6 B5 - . .'],
    ['G', 'B5 . G5 . D5 . G5 .'], ['A', 'C#6 . A5 . E5 . A5 .'], ['D', 'D6 C#6 D6 A5 F#5 . A5 .'], ['D', 'D6 - - - . . . .'],
  ] },
  // 宇宙：ピコピコの宇宙遊泳
  space: { bpm: 130, lead: 'chip', style: 'pico', bars: [
    ['A', 'A4 C#5 E5 A5 - E5 C#5 .'], ['F#m', 'A5 . F#5 . C#5 - . .'], ['D', 'D5 F#5 A5 D6 - A5 F#5 .'], ['E', 'B5 . G#5 . E5 - . .'],
    ['A', 'C#6 - A5 . E5 . A5 .'], ['F#m', 'C#6 - A5 . F#5 . A5 .'], ['D', 'D6 C#6 B5 A5 F#5 . D5 .'], ['E', 'E5 . G#5 . B5 - . .'],
    ['D', 'F#5 - - A5 - - D6 -'], ['E', 'E6 - D6 - B5 - G#5 -'], ['C#m', 'G#5 - - C#6 - - E6 -'], ['F#m', 'C#6 - B5 - A5 - F#5 -'],
    ['D', 'A5 F#5 D5 F#5 A5 . D6 .'], ['E', 'B5 G#5 E5 G#5 B5 . E6 .'], ['A', 'C#6 - - B5 A5 . E5 .'], ['A', 'A5 - - - . . . .'],
  ] },
};

HK.Music = class {
  constructor(cfg, sound) {
    this.cfg = cfg.audio;
    this.sound = sound;
    this.key = null;   // 今の曲
    this.bus = null;
  }

  // 音名（C4、F#5、Bb4）→ 半音の番号（A4 = 69）
  static midi(n) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(n);
    return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1);
  }
  // コードの構成音（低い音域）
  static chord(c) {
    const minor = c.endsWith('m'), root = HK.Music.midi((minor ? c.slice(0, -1) : c) + '3');
    return [root, root + (minor ? 3 : 4), root + 7];
  }

  // 毎フレーム呼ぶ。key = 流す曲（null で止める）
  update(key) {
    const ctx = this.sound.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (key !== this.key) {
      this.stop(this.key && key ? 0.35 : 0.15);
      this.key = key;
      if (key) this.start(HK.SONGS[key], ctx.currentTime + (this.switched ? 0.4 : 0.06));
      this.switched = !!key;
    }
    if (!this.key) return;
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05; // 画面を離れていた間は飛ばす
    this.schedule(ctx.currentTime + 0.22);
  }

  start(song, at) {
    const ctx = this.sound.ctx;
    this.song = song;
    this.step = 0;
    this.next = at;
    this.bus = ctx.createGain();
    this.bus.gain.value = this.cfg.bgm;
    this.bus.connect(this.sound.out);
    // 小節ごとに、鳴らす音と長さへ直しておく
    this.notes = song.bars.map(([, line]) => {
      const t = line.split(' ');
      return t.map((n, i) => {
        if (n === '-' || n === '.') return null;
        let len = 1;
        while (t[i + len] === '-') len++;
        return [HK.Music.midi(n), len];
      });
    });
  }

  stop(fade) {
    if (!this.bus) return;
    const bus = this.bus, ctx = this.sound.ctx, now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0, now, fade / 3);
    setTimeout(() => bus.disconnect(), fade * 1000 + 400);
    this.bus = null;
  }

  // 大事な合図が聞こえるように、少しの間だけ小さくする
  duck(time) {
    if (!this.bus) return;
    const g = this.bus.gain, now = this.sound.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(this.cfg.bgm * 0.35, now, 0.02);
    g.setTargetAtTime(this.cfg.bgm, now + time, 0.12);
  }

  schedule(until) {
    const s = this.song, eighth = 30 / s.bpm;
    while (this.next < until) {
      const bar = Math.floor(this.step / 8) % s.bars.length, i = this.step % 8;
      const at = this.next + (i % 2 ? eighth * (s.swing || 0) : 0);
      const n = this.notes[bar][i];
      if (n) this.lead(s.lead, n[0], at, n[1] * eighth);
      this.back(s.style, HK.Music.chord(s.bars[bar][0]), i, at, eighth, bar);
      this.step++;
      this.next += eighth;
    }
  }

  // ---- 楽器 ----
  osc(type, midi, at, dur, vol, { attack = 0.008, decay = 0, vibrato = 0, slide = 0, detune = 0 } = {}) {
    const ctx = this.sound.ctx, o = ctx.createOscillator(), g = ctx.createGain(), f = 440 * Math.pow(2, (midi - 69) / 12);
    o.type = type;
    o.detune.value = detune;
    o.frequency.setValueAtTime(slide ? f * Math.pow(2, slide / 12) : f, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(f, at + 0.05);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    if (decay) g.gain.setTargetAtTime(0, at + attack, decay);                 // はじく音
    else { g.gain.setValueAtTime(vol, Math.max(at + attack, at + dur - 0.05)); g.gain.linearRampToValueAtTime(0, at + dur); } // 伸ばす音
    const end = at + (decay ? decay * 6 : dur) + 0.02;
    if (vibrato && dur > 0.35) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 5.5; lg.gain.setValueAtTime(0, at + 0.12); lg.gain.linearRampToValueAtTime(vibrato, at + 0.3);
      l.connect(lg); lg.connect(o.detune); l.start(at); l.stop(end);
    }
    o.connect(g); g.connect(this.bus); o.start(at); o.stop(end);
  }

  drum(freq, at, dur, vol, q = 1) {
    const ctx = this.sound.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.sound.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(this.bus); s.start(at); s.stop(at + dur + 0.02);
  }

  lead(kind, m, at, len) {
    const d = len * 0.92;
    switch (kind) {
      case 'recorder':
        this.osc('triangle', m + 12, at, d, 0.2, { attack: 0.02, vibrato: 14 }); this.osc('sine', m + 24, at, d, 0.035, { attack: 0.02 });
        this.drum(2600, at, 0.04, 0.05); break; // 息の音
      case 'clarinet':
        this.osc('square', m, at, d, 0.085, { attack: 0.015, slide: -1, vibrato: 16 }); this.osc('triangle', m + 12, at, d, 0.06, { attack: 0.015 }); break;
      case 'steel':
        this.osc('sine', m, at, d, 0.24, { attack: 0.004, decay: 0.16 }); this.osc('sine', m + 12, at, d, 0.13, { attack: 0.004, decay: 0.1, detune: 6 });
        this.osc('triangle', m + 19, at, d, 0.04, { attack: 0.004, decay: 0.05 }); break;
      case 'trumpet':
        this.osc('sawtooth', m, at, d, 0.05, { attack: 0.02, vibrato: 14 }); this.osc('triangle', m, at, d, 0.14, { attack: 0.015 });
        this.osc('sine', m + 12, at, d, 0.1, { attack: 0.004, decay: 0.12 }); break; // 鉄琴を重ねる
      case 'chip':
        this.osc('square', m, at, d, 0.075, { attack: 0.004, vibrato: 20 }); this.osc('square', m, at + 0.23, d, 0.022, { attack: 0.004, detune: 8 }); // こだま
        this.osc('sine', m + 12, at, d, 0.05, { attack: 0.004, decay: 0.1 }); break;
    }
  }

  bass(m, at, vol = 0.3, decay = 0.11) { this.osc('triangle', m - 12, at, 0, vol, { decay }); }
  stab(ch, at, type, vol, decay = 0.06) { for (const m of ch) this.osc(type, m + 12, at, 0, vol, { decay }); }
  kick(at, vol = 0.32) { this.osc('sine', 33, at, 0, vol, { decay: 0.05, slide: 18 }); }
  bell(m, at, vol) { this.osc('sine', m, at, 0, vol, { attack: 0.003, decay: 0.12 }); }

  // 伴奏。i = 小節の中の8分音符の位置（0〜7）
  back(style, ch, i, at, eighth, bar) {
    const [root, , fifth] = ch, low = root > 57 ? root - 12 : root;
    switch (style) {
      case 'march': // ズン・チャッ
        if (i % 4 === 0) { this.bass(i ? fifth - 12 : low, at); this.kick(at, 0.2); }
        if (i % 4 === 2) { this.stab(ch, at, 'triangle', 0.055); this.drum(1900, at, 0.05, 0.22, 3); }
        if (i === 7 || i === 3) this.drum(3200, at, 0.03, 0.08, 4);
        if (i === 6 && bar % 4 === 3) this.bell(fifth + 24, at, 0.08);
        break;
      case 'chindon': // 太鼓と鉦
        if (i % 4 === 0) { this.bass(i ? fifth - 12 : low, at, 0.32); this.kick(at, 0.28); }
        if (i % 2 === 0 && i % 4) { this.stab(ch, at, 'square', 0.022, 0.05); this.drum(900, at, 0.07, 0.25, 1.5); }
        if ([0, 2, 3, 4, 6, 7].includes(i)) this.drum(5200, at, 0.05, i % 4 === 0 ? 0.12 : 0.07, 9);
        break;
      case 'calypso': // 3・3・2 のリズム
        if ([0, 3, 6].includes(i)) this.bass([low, fifth - 12, low + 12][i / 3], at, 0.3, 0.13);
        if (i % 4 === 0) this.kick(at, 0.18);
        if ([1, 3, 4, 7].includes(i)) this.stab(ch, at, 'triangle', 0.045);
        this.drum(6800, at, 0.035, i % 2 ? 0.1 : 0.05, 1.2);                 // シェイカー
        if (i === 2 || i === 5) this.drum(i === 2 ? 1500 : 1150, at, 0.05, 0.2, 6);
        break;
      case 'run': // 駆け足
        this.bass(i % 2 ? low + 12 : low, at, i % 2 ? 0.16 : 0.27, 0.07);
        if (i % 4 === 0) this.kick(at, 0.32);
        if (i % 4 === 2) { this.drum(1700, at, 0.09, 0.32, 0.8); this.stab(ch, at, 'triangle', 0.05); }
        if (i % 2) this.drum(7200, at, 0.03, 0.08, 1.5);
        if (bar % 4 === 3 && i > 5) this.drum(1700, at, 0.06, 0.2, 0.8);
        break;
      case 'pico': // きらきらのアルペジオ
        this.osc('square', ch[[0, 1, 2, 1, 0, 2, 1, 2][i]] + 24, at, 0, 0.022, { decay: 0.05 });
        if (i % 2 === 0) this.bass(i % 4 ? low + 12 : low, at, 0.25, 0.09);
        if (i % 4 === 0) this.kick(at, 0.27);
        if (i % 4 === 2) this.drum(2400, at, 0.07, 0.2, 1);
        if (i % 2) this.drum(8000, at, 0.025, 0.07, 2);
        if (i === 0 && bar % 4 === 0) this.bell(root + 36, at, 0.07);
        break;
    }
  }
};
