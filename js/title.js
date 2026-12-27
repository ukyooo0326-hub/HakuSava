// 表紙のムービー。学校を出て、帰り道がマグマに変わっていく。終わったあとは最後の場面が動き続ける
// 奥行き d (m) の場所は、1m が F / d ピクセルに見える。カメラは学校の方を向いたまま後ろへ下がる
HK.Title = class {
  constructor(view, cfg) {
    this.view = view;
    this.c = cfg.title;
    this.t = 0;
    this.waiting = true; // 「タップではじめる」を待つ間は、学校の前で止めておく
    this.fade = false;
    this.events = [];
    this.embers = Array.from({ length: 26 }, (_, i) => ({ x: (i * 0.618) % 1, v: 0.5 + (i * 0.37) % 0.6, p: (i * 0.29) % 1, r: 0.5 + (i * 0.43) % 0.7 }));
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) this.finish();
  }

  get done() { return this.t >= this.c.end; }
  finish() { this.waiting = false; this.t = Math.max(this.t, this.c.end); }
  // fade: 暗転から始めるか（待ち画面からは、そのままつなげる）
  play(fade) { this.waiting = false; this.fade = fade; this.t = 0; this.events.push({ type: 'chime' }); }

  update(dt) {
    const c = this.c, a = this.t, b = (this.t += dt), at = s => a < s && b >= s;
    if (at(c.melt)) this.events.push({ type: 'rumble' });
    if (at(c.notice)) this.events.push({ type: 'gasp' });
    if (at(c.end)) this.events.push({ type: 'logo' });
    if (b > c.out && b < c.notice && Math.floor(a * 3.4) !== Math.floor(b * 3.4)) this.events.push({ type: 'step', foot: Math.floor(b * 3.4) % 2 });
  }

  draw(dt) {
    if (!this.waiting) this.update(dt);
    const v = this.view, g = v.g, c = this.c, t = this.t, W = v.W, H = v.H;
    const ease = (a, b) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
    const F = W * 1.1, hy = H * .37, far = 14 + 34 * ease(c.out + .7, c.notice);      // 学校までの距離
    const camH = (H * .69 - hy) / (F / 2.35);                                        // 立ち止まったとき足元が画面の69%に来る高さ
    const melt = Math.max(0, (t - c.melt) / (c.notice - c.melt));                     // 0 → 1 → …
    const hot = ease(c.melt, c.notice + .6);
    const cam = { F, hy, camH, far, W, H, X: (x, d) => W / 2 + x * F / d, Y: (y, d) => hy + (camH - y) * F / d };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;

    this.sky(g, cam, hot, t);
    this.school(g, cam, ease(.4, c.out));
    this.ground(g, cam, melt);
    this.sides(g, cam, hot);
    this.line(g, cam, hot);

    // 主人公：玄関から出て、カメラの前まで追いついてくる
    const near = ease(c.out - .3, c.out + 2.6), d = 1 / ((1 - near) / 13.6 + near / 2.35);
    if (t > c.out - .3) this.kid(g, cam, d, t);

    // 火の粉
    if (hot > 0) for (const e of this.embers) {
      const u = (e.p + t * .16 * e.v) % 1, x = (e.x + Math.sin(t * e.v + e.p * 9) * .03) * W, y = H * (1.02 - u * .8);
      g.globalAlpha = hot * Math.sin(u * Math.PI);
      g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(x, y, W * .006 * e.r, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    if (this.fade && t < .6) { g.fillStyle = `rgba(26,13,24,${1 - t / .6})`; g.fillRect(0, 0, W, H); }
  }

  sky(g, k, hot, t) {
    const { W, H, hy } = k;
    const paint = (cols, a) => {
      const s = g.createLinearGradient(0, 0, 0, hy);
      cols.forEach((c, i) => s.addColorStop(i / (cols.length - 1), c));
      g.globalAlpha = a; g.fillStyle = s; g.fillRect(0, 0, W, hy + 2); g.globalAlpha = 1;
    };
    paint(['#5a6fb5', '#f0a37c', '#ffd896'], 1);
    if (hot) paint(['#3b0f2e', '#a82a2c', '#ff8a3c'], hot);
    g.fillStyle = hot > .5 ? '#ffd36b' : '#fff1c4';
    g.beginPath(); g.arc(W * .76, hy - W * .17, W * .085, 0, 7); g.fill();
    // 雲
    g.fillStyle = hot > .5 ? 'rgba(90,20,40,.5)' : 'rgba(255,236,220,.75)';
    for (let i = 0; i < 4; i++) {
      const x = ((i * .31 + t * .006) % 1.3 - .15) * W, y = hy * (.2 + .17 * i), r = W * (.05 + .012 * (i % 2));
      for (const [dx, dy, q] of [[-1.3, .2, .7], [0, 0, 1], [1.2, .25, .75]]) { g.beginPath(); g.ellipse(x + dx * r, y + dy * r, r * q * 1.3, r * q * .6, 0, 0, 7); g.fill(); }
    }
  }

  school(g, k, open) {
    const s = k.F / k.far, x0 = k.W / 2, y0 = k.Y(0, k.far);
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x0 + x * s, y0 - y * s, w * s + .5, h * s + .5); };
    // 街並みと木
    for (let i = -8; i <= 8; i++) { const h = 3 + (i * i * 7 % 5) * .5; rect(i * 5 - 2.5, h, 5, h, i % 2 ? '#a9788a' : '#b98795'); }
    rect(-10, 7.6, 20, 7.6, '#f1dfc0');                       // 校舎
    rect(-10, 7.9, 20, .4, '#a4604f');
    rect(-2.3, 10.4, 4.6, 10.4, '#f8ead0');                    // 時計のある正面
    g.fillStyle = '#a4604f'; g.beginPath(); g.moveTo(x0 - 2.8 * s, y0 - 10.4 * s); g.lineTo(x0, y0 - 12 * s); g.lineTo(x0 + 2.8 * s, y0 - 10.4 * s); g.fill();
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const x = side * (3.4 + i * 1.75) - .6;
      rect(x, 6.9 - j * 2.3, 1.25, 1.3, '#7d5148'); rect(x + .08, 6.8 - j * 2.3, 1.09, 1.1, (i * 3 + j) % 4 ? '#ffd98c' : '#9cc3d8');
    }
    g.fillStyle = '#7d5148'; g.beginPath(); g.arc(x0, y0 - 8.4 * s, 1.15 * s, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x0, y0 - 8.4 * s, .98 * s, 0, 7); g.fill();
    g.strokeStyle = '#3a2430'; g.lineWidth = Math.max(1, .14 * s); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0 - 9.1 * s); g.lineTo(x0, y0 - 8.4 * s); g.lineTo(x0 + .43 * s, y0 - 8.15 * s); g.stroke();
    rect(-1.7, 5.9, 3.4, .95, '#a4604f');
    g.fillStyle = '#fff'; g.font = `700 ${.55 * s}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('白線小学校', x0, y0 - 5.4 * s); g.textBaseline = 'alphabetic';
    rect(-1.6, 3.3, 3.2, 3.3, '#7d5148');                     // 玄関
    rect(-1.4, 3.1, 2.8, 3.1, '#ffe9ac');
    const w = 1.4 * (1 - open * .85);
    rect(-1.4, 3.1, w, 3.1, '#5b8fa8'); rect(1.4 - w, 3.1, w, 3.1, '#5b8fa8');
    for (const side of [-1, 1]) {                              // いちょう
      rect(side * 7.4 - .2, 2, .4, 2, '#6d4634');
      for (const [dx, dy, r] of [[0, 3.6, 1.5], [-.9, 2.8, 1.1], [.9, 2.8, 1.1]]) { g.fillStyle = dx ? '#e9a92c' : '#f6c344'; g.beginPath(); g.arc(x0 + (side * 7.4 + dx) * s, y0 - dy * s, r * s, 0, 7); g.fill(); }
    }
  }

  // 地面を横に細く切り、奥行きに合わせて模様を伸び縮みさせて並べる
  ground(g, k, melt) {
    const { W, H, hy, F, camH, far } = k, v = this.view, tileM = 4.2;
    const top = Math.floor(k.Y(0, far)), step = Math.max(2, Math.round(H / 260));
    const smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    const layer = (img, y, a, shift) => {
      if (a <= 0) return;
      img.pattern = img.pattern || g.createPattern(img, 'repeat');
      const d = F * camH / (y + step / 2 - hy), kx = F / d * tileM / img.width;
      const px = img.width / tileM, tex = (((far - d + shift) * px) % img.height + img.height) % img.height;
      const ky = Math.max(.02, step / Math.max(.5, d * d / (F * camH) * step * px)); // この段の高さに入る模様の量
      g.globalAlpha = a;
      g.setTransform(kx, 0, 0, ky, W / 2, y - tex * ky);
      g.fillStyle = img.pattern;
      g.fillRect(-W / 2 / kx, tex, W / kx, step / ky + .5 / ky);
    };
    const pulse = .5 + .3 * Math.sin(this.t * 2.1);
    for (let y = top; y < H; y += step) {
      const q = (y - hy) / (H - hy), crack = smooth((melt * 1.7 - q) / .45), lava = smooth((melt * 1.7 - .4 - q) / .45);
      if (lava < 1) layer(v.asphalt, y, 1, 0);
      layer(v.lava[0], y, lava, 0);
      layer(v.glow[0], y, Math.max(crack * (1 - lava), lava * pulse), 0);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    // 遠くはかすませる
    const haze = g.createLinearGradient(0, top, 0, top + H * .12), col = melt > .3 ? '255,120,50' : '255,206,150';
    haze.addColorStop(0, `rgba(${col},.75)`); haze.addColorStop(1, `rgba(${col},0)`);
    g.globalAlpha = 1; g.fillStyle = haze; g.fillRect(0, top, W, H * .12);
  }

  // 塀と電柱。流れていくことで歩いている感じを出す
  sides(g, k, hot) {
    const { far, X, Y } = k, x = 2.7, h = 1.25, unit = 1.8;
    const from = Math.min(far - 1, 40), items = [];
    for (let i = Math.floor((far - from) / unit); far - i * unit > 1.1; i++) if (i >= 3) items.push(i); // 手前ほど後に描く
    for (const i of items) {
      const d0 = far - i * unit, d1 = Math.max(.7, d0 - unit);
      for (const s of [-1, 1]) {
        const quad = (y0, y1, a, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(X(s * x, a), Y(y0, a)); g.lineTo(X(s * x, a), Y(y1, a)); g.lineTo(X(s * x, b), Y(y1, b)); g.lineTo(X(s * x, b), Y(y0, b)); g.fill(); };
        quad(0, h, d0, d1, '#6a3f4b');
        const e = (d0 - d1) * .05;
        quad(.04, h / 2 - .02, d0 - e, d1 + e, i % 2 ? '#b98079' : '#ae756f');
        quad(h / 2 + .02, h - .04, d0 - e, d1 + e, i % 2 ? '#c48b81' : '#b98079');
        if (hot) { g.globalAlpha = hot * .35; quad(0, .5, d0, d1, '#ff7a2c'); g.globalAlpha = 1; }
        if (i % 5 === (s > 0 ? 2 : 0) && d0 > 1.6) { // 電柱
          const px = X(s * (x + .35), d0), w = .22 * k.F / d0;
          g.fillStyle = '#5b4a55'; g.fillRect(px - w / 2, Y(6.5, d0), w, Y(0, d0) - Y(6.5, d0));
          g.fillRect(px - w * 3, Y(6, d0), w * 6, w * .6); g.fillRect(px - w * 2.4, Y(5.4, d0), w * 4.8, w * .5);
        }
      }
    }
  }

  line(g, k, hot) {
    const { far, X, Y } = k, w = .34, left = [], right = [];
    for (let i = 0; i <= 90; i++) {
      const d = 1 / ((1 - i / 90) / (far - .5) + (i / 90) / 1.02);
      // マグマになると、奥の線がうねりだす
      const x = hot * Math.min(.27 * d, 1.9) * Math.sin(Math.max(0, 1 / 2.6 - 1 / d) * 21);
      left.push([X(x - w, d), Y(0, d)]); right.unshift([X(x + w, d), Y(0, d)]);
    }
    g.beginPath(); [...left, ...right].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
    if (hot) { g.strokeStyle = `rgba(58,8,18,${.85 * hot})`; g.lineWidth = k.W * .014; g.lineJoin = 'round'; g.stroke(); }
    g.fillStyle = hot > .5 ? '#fff' : '#f4ece4'; g.fill();
  }

  // 主人公の正面。足元が原点、身長は約1.5m（2頭身）
  kid(g, k, d, t) {
    const c = this.c, s = k.F / d, scared = t > c.notice && t < c.brave, brave = t >= c.brave;
    const walking = t < c.notice, w = t * 10.7, swing = walking ? Math.sin(w) : 0, idle = Math.sin(t * 2.6);
    const jump = t - c.notice, hop = jump > 0 && jump < .42 ? Math.sin(jump / .42 * Math.PI) * .22 : 0;
    const bob = walking ? Math.abs(Math.cos(w)) * .045 : 0;
    const tremble = scared ? Math.sin(t * 55) * .008 : 0;
    g.save();
    g.translate(k.X(tremble, d), k.Y(0, d));
    g.scale(s, s);
    const oval = (x, y, rx, ry, col, rot = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); };
    const limb = (x0, y0, x1, y1, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const box = (x, y, bw, bh, r, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + bw, y, x + bw, y + bh, r); g.arcTo(x + bw, y + bh, x, y + bh, r); g.arcTo(x, y + bh, x, y, r); g.arcTo(x, y, x + bw, y, r); g.fill(); };
    const skin = '#ffd9b8', skinDark = '#f2b48e', hair = '#4a2c25';

    oval(0, 0, .3 * (1 - hop), .07, 'rgba(50,15,30,.35)');
    g.translate(0, -hop);
    // 足
    for (const q of [-1, 1]) {
      const lift = Math.max(0, swing * q) * .1 + (hop ? .03 : 0), x = q * .115;
      limb(x, -.24, x, -.12 - lift, .11, skin);
      limb(x, -.1 - lift, x, -.09 - lift, .115, '#fff');
      oval(x + q * .012, -.035 - lift, .09, .055, '#fff'); oval(x + q * .012, -.015 - lift, .09, .03, '#3f66c2');
    }
    g.translate(0, -bob);
    const breath = walking ? 0 : idle * .006;
    box(-.3, -.62, .6, .36, .09, '#a3142a'); box(-.28, -.61, .56, .3, .08, '#dd2c42');           // ランドセル
    box(-.2, -.34, .4, .15, .05, '#2f4c96');                                                      // ズボン
    g.fillStyle = '#25407f'; g.fillRect(-.012, -.26, .024, .08);
    box(-.21, -.6 - breath, .42, .32 + breath, .1, '#fffdf8');                                    // シャツ
    limb(-.13, -.57, -.14, -.36, .06, '#e8364c'); limb(.13, -.57, .14, -.36, .06, '#e8364c');     // 肩ひも
    oval(-.14, -.44, .02, .016, '#ffd34d'); oval(.14, -.44, .02, .016, '#ffd34d');
    // 腕：歩く→ばんざい→こぶし
    for (const q of [-1, 1]) {
      const a = scared ? [q * .4, -.74 + Math.sin(t * 40 + q) * .012] : brave ? [q * .3, -.42 + idle * .01] : [q * .3, -.34 - swing * q * .07];
      limb(q * .2, -.52, a[0], a[1], .1, '#fffdf8'); oval(a[0], a[1], .062, .062, skin);
    }

    // 頭
    const tilt = walking ? Math.sin(w / 2) * .035 : brave ? idle * .02 : 0;
    g.translate(0, -.6 + breath); g.rotate(tilt); g.translate(0, -.32);
    oval(0, -.02, .4, .37, hair);
    oval(-.375, .06, .06, .075, skinDark); oval(.375, .06, .06, .075, skinDark);
    oval(0, .035, .365, .315, skin);
    // 前髪
    g.fillStyle = hair; g.beginPath(); g.moveTo(-.38, .02);
    g.quadraticCurveTo(-.36, -.34, 0, -.35); g.quadraticCurveTo(.36, -.34, .38, .02);
    for (const [x, y, cx, cy] of [[.25, -.1, .32, -.1], [.13, -.06, .2, -.12], [.02, -.1, .07, -.13], [-.11, -.05, -.04, -.12], [-.25, -.1, -.18, -.12], [-.38, .02, -.31, -.1]]) g.quadraticCurveTo(cx, cy, x, y);
    g.fill();
    // 目
    const blink = !scared && t % 3.1 > 2.97 ? .12 : 1, look = brave ? 0 : Math.sin(t * .9) * .008;
    for (const q of [-1, 1]) {
      const x = q * .155;
      if (scared) {
        oval(x, .06, .082, .1, '#fff'); g.strokeStyle = '#3a211d'; g.lineWidth = .016; g.beginPath(); g.ellipse(x, .06, .082, .1, 0, 0, 7); g.stroke();
        oval(x, .075, .026, .034, '#3a211d'); oval(x + .01, .062, .009, .011, '#fff');
      } else {
        g.save(); g.translate(x + look, .065); g.scale(1, blink);
        oval(0, 0, .063, .088, '#3a211d'); oval(0, .032, .045, .045, '#8a4f36');
        oval(.02, -.034, .024, .029, '#fff'); oval(-.022, .036, .012, .014, '#fff');
        g.restore();
      }
      // まゆ
      const by = scared ? -.095 : -.062;
      g.strokeStyle = hair; g.lineWidth = .022; g.beginPath();
      const inner = brave ? .028 : scared ? -.022 : 0, outer = brave ? -.018 : scared ? .012 : .006;
      g.moveTo(q * .1, by + inner); g.quadraticCurveTo(q * .15, by - .018, q * .21, by + outer); g.stroke();
      oval(q * .245, .165, .055, .034, scared ? 'rgba(150,170,220,.35)' : 'rgba(255,120,110,.5)'); // ほっぺ
    }
    oval(0, .125, .013, .009, skinDark);
    // 口
    if (scared) { oval(0, .225, .045, .06, '#8c2f35'); oval(0, .25, .028, .025, '#f08a88'); }
    else if (brave) { g.strokeStyle = '#8c3a35'; g.lineWidth = .02; g.lineCap = 'round'; g.beginPath(); g.moveTo(-.06, .19); g.quadraticCurveTo(.005, .235, .075, .175); g.stroke(); }
    else {
      g.fillStyle = '#9c3138'; g.beginPath(); g.moveTo(-.075, .175); g.quadraticCurveTo(0, .195, .075, .175); g.quadraticCurveTo(.06, .275, 0, .275); g.quadraticCurveTo(-.06, .275, -.075, .175); g.fill();
      oval(0, .25, .035, .02, '#f5908c');
    }
    // 汗
    if (scared) for (const q of [-1, 1]) { const u = (t * 2.2) % 1; oval(q * (.43 + u * .1), -.1 - u * .08, .022, .035, `rgba(150,215,255,${1 - u})`, q * .7); }
    // 黄色い帽子
    g.fillStyle = '#ffd22e'; g.beginPath(); g.moveTo(-.37, -.16); g.bezierCurveTo(-.36, -.56, .36, -.56, .37, -.16); g.fill();
    g.fillStyle = '#ffe36a'; g.beginPath(); g.ellipse(-.12, -.35, .1, .055, -.5, 0, 7); g.fill();
    g.strokeStyle = '#eab01b'; g.lineWidth = .014; g.beginPath(); g.moveTo(0, -.455); g.quadraticCurveTo(.02, -.32, 0, -.2); g.stroke();
    g.fillStyle = '#d2473d'; g.fillRect(-.365, -.225, .73, .05);
    oval(0, -.165, .45, .075, '#e3a413'); oval(0, -.18, .45, .068, '#ffda45');
    g.restore();

    if (scared && jump > .05) { // びっくりマーク
      const p = Math.min(1, jump / .15);
      g.save(); g.translate(k.X(.5, d), k.Y(1.45, d)); g.scale(s * p, s * p); g.rotate(.2);
      g.fillStyle = '#ffe14a'; g.strokeStyle = '#3a0d1a'; g.lineWidth = .04; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-.045, -.24); g.lineTo(.045, -.24); g.lineTo(.02, 0); g.lineTo(-.02, 0); g.closePath(); g.stroke(); g.fill();
      g.beginPath(); g.arc(0, .07, .032, 0, 7); g.stroke(); g.fill();
      g.restore();
    }
  }
};
