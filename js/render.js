// 描画。game の状態を読むだけで、進行には影響しない
HK.Renderer = class {
  constructor(canvas, cfg) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.cfg = cfg;
    // 背景ごとの溶岩の色：[地の色, 割れ目の色, 光る割れ目の色]
    const colors = [
      [[150, 34, 26], [235, 106, 32], [255, 170, 50]],   // 住宅街
      [[132, 20, 62], [240, 84, 84], [255, 190, 90]],    // 商店街
      [[10, 58, 92], [238, 112, 46], [255, 176, 70]],    // 海の上
      [[24, 14, 58], [178, 58, 190], [255, 130, 210]],   // 宇宙
    ];
    const base = this.lavaMap(5), glow = this.lavaMap(11);
    this.lava = colors.map(c => this.paint(base, k => [...c[0].map((v, i) => v + (c[1][i] - v) * k), 255]));
    this.glow = colors.map(c => this.paint(glow, k => [...c[2], 255 * k * Math.sqrt(k)]));
    this.asphalt = this.makeAsphalt();
    this.reset();
    this.resize();
  }

  reset() {
    this.camY = 0;
    this.walk = 0;
    this.squash = 0;
    this.shake = 0;
    this.time = this.time || 0;
    this.dust = [];
  }

  resize() {
    const v = this.cfg.view, h = innerHeight, w = Math.min(innerWidth, h * v.maxAspect);
    const dpr = Math.min(v.maxDpr, devicePixelRatio || 1);
    document.getElementById('stage').style.width = w + 'px';
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.W = this.canvas.width; this.H = this.canvas.height;
    this.S = this.W / v.widthM; // 1m のピクセル数
  }

  X(x) { return this.W / 2 + x * this.S; }
  Y(y) { return this.H * this.cfg.view.playerFromTop - (y - this.camY) * this.S; }

  // 継ぎ目なくつながる溶岩の模様。割れ目に近いほど 1 に近い値を返す
  lavaMap(seed) {
    const n = 256, out = new Float32Array(n * n), pts = [];
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) pts.push([(i + rnd() * .7) * n / 6, (j + rnd() * .7) * n / 6]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let a = 1e9, b = 1e9;
      const wx = x + 5 * Math.sin(y * Math.PI * 2 * 3 / n), wy = y + 5 * Math.sin(x * Math.PI * 2 * 3 / n);
      for (const p of pts) {
        let dx = Math.abs(wx - p[0]), dy = Math.abs(wy - p[1]);
        if (dx > n / 2) dx = n - dx;
        if (dy > n / 2) dy = n - dy;
        const d = dx * dx + dy * dy;
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      const k = Math.max(0, 1 - (Math.sqrt(b) - Math.sqrt(a)) / 15);
      out[y * n + x] = k * k;
    }
    return out;
  }

  paint(map, color) {
    const n = 256, c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d'), img = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) img.data.set(color(map[i]), i * 4);
    g.putImageData(img, 0, 0);
    return c;
  }

  makeAsphalt() {
    const n = 256, c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d');
    g.fillStyle = '#6f6468'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = i % 2 ? '#ffffff12' : '#00000018';
      g.fillRect(Math.random() * n, Math.random() * n, 2, 2);
    }
    return c;
  }

  // 模様を敷き詰める。パターン塗りなので継ぎ目が出ない
  tile(img, sizeM, ox, oy) {
    const g = this.g, k = sizeM * this.S / img.width, s = sizeM * this.S;
    const dx = (ox * this.S) % s, dy = ((this.camY + oy) * this.S) % s;
    img.pattern = img.pattern || g.createPattern(img, 'repeat');
    g.save();
    g.translate(dx, dy);
    g.scale(k, k);
    g.fillStyle = img.pattern;
    g.fillRect(-dx / k, -dy / k, this.W / k, this.H / k);
    g.restore();
  }

  onEvent(e, game) {
    const p = game.p;
    if (e.type === 'jump') { this.squash = -0.22; this.puff(p.x, p.y, 4); }
    if (e.type === 'land') { this.squash = 0.3; this.puff(p.x, p.y, 7); }
    if (e.type === 'safe') { this.shake = 0.2; this.squash = -0.2; }
    if (e.type === 'fail') this.shake = e.reason === 'dark' ? 0 : 0.25;
  }

  puff(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n + Math.random();
      this.dust.push({ x, y, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 0.7, life: 0.32 });
    }
  }

  draw(game, dt, hold) {
    const g = this.g, c = this.cfg, p = game.p, S = this.S;
    this.time += dt;
    this.camY += (p.y - this.camY) * (1 - Math.exp(-dt / c.view.cameraLag));
    // 1 = 溶岩が消えて普通の道に見えている
    const over = game.cleared ? game.clearT : game.failT;
    const real = game.state === 'play' || game.state === 'ready' ? 0 : Math.min(1, over / c.fail.fadeTime);
    this.shake = Math.max(0, this.shake - dt);
    const top = this.camY + this.H * c.view.playerFromTop / S, bottom = top - this.H / S;

    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.shake > 0) g.translate((Math.random() - .5) * S * this.shake, (Math.random() - .5) * S * this.shake);

    if (real < 1) {
      const m = c.zoneM, co = game.course, z0 = co.zoneAt(bottom), z1 = co.zoneAt(top), glow = 0.45 + 0.3 * Math.sin(this.time * 2.1);
      for (let i = z0; i <= z1; i++) {
        const theme = co.mode.zones[i].theme;
        // 背景の境目で切り分けて描く
        const y1 = i === z1 ? -S : this.Y((i + 1) * m), y0 = i === z0 ? this.H + S : this.Y(i * m);
        g.save();
        g.beginPath(); g.rect(-S, y1, this.W + 2 * S, y0 - y1); g.clip();
        this.tile(this.lava[theme], 5.4, 0, 0);
        g.globalAlpha = glow;
        this.tile(this.glow[theme], 6.6, Math.sin(this.time * .4) * .4, this.time * .15);
        g.restore();
      }
    }
    if (real > 0) { g.globalAlpha = real; this.tile(this.asphalt, 5, 0, 0); }
    g.globalAlpha = 1;

    this.drawLanes(real, game.course.goal);
    this.drawWalls(game, top, bottom, real);
    for (const r of game.course.roads) if (r.y > bottom - 2 && r.y < top + 2) this.drawRoad(r, real);
    this.drawLine(game, top, bottom, real);
    if (real < 1) for (const r of game.course.roads) if (r.y > bottom - 2 && r.y < top + 2) this.drawSideCar(game, r, 1 - real);
    if (real < 1) for (const car of game.traffic) this.drawLaneCar(car, 1 - real);
    if (game.course.goal && top > game.course.goal - 1) this.drawHome(game, top);
    this.drawDust(dt);
    this.drawKid(game, dt, hold, real);
    this.drawLight(game, real);
    if (real < 1) this.drawWarnings(game, top, bottom);
  }

  // 車道。溶岩の上に暗い帯として見せる
  drawLanes(real, goal) {
    const g = this.g, S = this.S, L = this.cfg.lanes, w = L.width * S;
    g.save();
    if (goal) { g.beginPath(); g.rect(-S, Math.max(-S, this.Y(goal)), this.W + 2 * S, this.H * 2); g.clip(); } // 家の前には車道がない
    for (const lane of [L.a, L.b]) {
      const x = this.X(lane.x) - w / 2;
      g.fillStyle = real > .5 ? 'rgba(50,42,50,.35)' : 'rgba(44,14,34,.62)';
      g.fillRect(x, 0, w, this.H);
      // 進行方向の矢印が車と同じ向きへ流れる
      g.strokeStyle = real > .5 ? 'rgba(255,255,255,.12)' : 'rgba(255,190,110,.3)';
      g.lineWidth = S * .1; g.lineCap = 'round'; g.lineJoin = 'round';
      const gap = 4 * S, up = lane.dir;
      const flow = ((this.camY * S - up * this.time * 1.2 * S) % gap + gap) % gap;
      for (let y = flow - gap; y < this.H + gap; y += gap) {
        g.beginPath(); g.moveTo(x + w * .36, y + up * S * .18); g.lineTo(x + w * .5, y - up * S * .18); g.lineTo(x + w * .64, y + up * S * .18); g.stroke();
      }
    }
    g.restore();
  }

  // 道の両端。背景ごとに変わる
  drawWalls(game, top, bottom, real) {
    const g = this.g, S = this.S, B = 1.6, w = 0.42 * S, h = B * S;
    const roads = game.course.roads, rh = this.cfg.car.roadHalf;
    const hash = n => { const v = Math.sin(n * 91.7) * 4375.85; return v - Math.floor(v); };
    for (let i = Math.floor(bottom / B) - 1; i * B < top + 2; i++) {
      const y = i * B;
      if (roads.some(r => y + B > r.y - rh && y < r.y + rh)) continue;
      const sy = this.Y(y + B), theme = real > .5 ? 0 : game.course.themeAt(y);
      for (const side of [0, 1]) {
        const id = i * 2 + side, q = hash(id);
        g.save();
        // 右端は左右反転して、どちらも画面の端が x = 0 になるように描く
        if (side) { g.translate(this.W, sy); g.scale(-1, 1); } else g.translate(0, sy);
        if (theme === 0) {
          g.fillStyle = '#5a3440'; g.fillRect(0, 0, w, h);
          g.fillStyle = i % 2 ? '#a8696a' : '#9c5f64'; g.fillRect(0, S * .03, w - S * .08, h - S * .06);
          if (q < .3) { // 生け垣
            g.fillStyle = '#4d6b3c';
            for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(w * .45, h * (k + .5) / 4, S * .26, 0, 7); g.fill(); }
          }
        } else if (theme === 1) { // 商店の日よけ
          const col = ['#e2483d', '#2f8f83', '#e0912f', '#4a6fc4'][Math.floor(q * 4)];
          for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#fff3dc' : col; g.fillRect(0, h * k / 6, w, h / 6 + 1); }
          g.fillStyle = 'rgba(40,5,25,.35)'; g.fillRect(w - S * .07, 0, S * .07, h);
          if (i % 2) { // ちょうちん
            g.fillStyle = '#ff5a3c'; g.beginPath(); g.ellipse(w, h * .5, S * .13, S * .18, 0, 0, 7); g.fill();
            g.fillStyle = '#ffe9a8'; g.beginPath(); g.ellipse(w, h * .5, S * .06, S * .12, 0, 0, 7); g.fill();
          }
        } else if (theme === 2) { // 橋の手すりと海
          g.fillStyle = '#0c6a92'; g.fillRect(0, 0, w, h + 1);
          g.strokeStyle = '#8fdcec'; g.lineWidth = S * .04; g.lineCap = 'round';
          const wx = w * (.2 + .15 * Math.sin(this.time * 1.5 + id));
          g.beginPath(); g.moveTo(wx, h * (.2 + q * .6)); g.lineTo(wx + S * .16, h * (.2 + q * .6)); g.stroke();
          g.fillStyle = '#e9e2d3'; g.fillRect(w - S * .09, 0, S * .09, h + 1);
          g.fillRect(w - S * .16, h * .4, S * .2, S * .14);
        } else { // 星と惑星
          g.fillStyle = '#0b0726'; g.fillRect(0, 0, w, h + 1);
          for (let k = 0; k < 4; k++) {
            const a = hash(id * 7 + k), b = hash(id * 13 + k);
            g.fillStyle = `rgba(255,255,255,${.45 + .45 * Math.sin(this.time * 3 + a * 20)})`;
            g.fillRect(a * w * .9, b * h, S * .045, S * .045);
          }
          if (q < .22) {
            g.fillStyle = q < .11 ? '#f2b04c' : '#66c6d8'; g.beginPath(); g.arc(w * .4, h * .5, S * .26, 0, 7); g.fill();
            g.strokeStyle = '#f7e2ff'; g.lineWidth = S * .05; g.beginPath(); g.ellipse(w * .4, h * .5, S * .4, S * .1, -.4, 0, 7); g.stroke();
          }
        }
        g.restore();
      }
    }
  }

  drawRoad(r, real) {
    const g = this.g, S = this.S, rh = this.cfg.car.roadHalf;
    g.fillStyle = real > .5 ? '#5d5459' : '#54323f';
    g.fillRect(0, this.Y(r.y + rh), this.W, 2 * rh * S);
    g.fillStyle = '#ffb765';
    g.fillRect(0, this.Y(r.y + rh) - S * .03, this.W, S * .06);
    g.fillRect(0, this.Y(r.y - rh) - S * .03, this.W, S * .06);
  }

  drawLine(game, top, bottom, real) {
    const co = game.course, t = game.t, cell = this.cfg.crumble.cell, end = top + 1;
    let from = Math.max(bottom - 1, co.parts[0].y0);
    // 現実に戻ると、白線はただの路側帯に戻る
    if (real > 0) return this.strip(co, from, co.goal ? Math.min(end, co.goal) : end, real, 1, '#ddd3cc', 1 - real);
    for (const f of co.features) {
      if (f.y1 < from) continue;
      if (f.y0 > end) break;
      this.strip(co, from, f.y0);
      if (f.type === 'blink') this.drawBlink(co, f, t);
      if (f.type === 'crumble') this.drawCrumble(co, f, t, cell);
      from = f.y1;
    }
    this.strip(co, from, end);
  }

  // 線の終わりの目印と、わが家
  drawHome(game, top) {
    const g = this.g, S = this.S, co = game.course, h = this.cfg.home;
    const doorX = this.X(co.lineX(co.goal + 1)), base = this.Y(co.goal + h.yard + .15), open = game.cleared ? Math.min(1, game.clearT / .35) : 0;

    // 「ここで跳ぶ」の矢印
    if (!game.cleared && !game.p.big) {
      for (let i = 0; i < 3; i++) {
        const y = this.Y(co.goal - h.launch + .55 + i * .85), k = (this.time * 3 - i) % 3;
        g.strokeStyle = k > 0 && k < 1 ? '#ff5a2c' : '#ffb08c'; g.lineWidth = S * .13; g.lineCap = g.lineJoin = 'round';
        g.beginPath(); g.moveTo(doorX - S * .22, y + S * .1); g.lineTo(doorX, y - S * .12); g.lineTo(doorX + S * .22, y + S * .1); g.stroke();
      }
    }

    // 庭と壁
    g.fillStyle = '#5f7f45'; g.fillRect(-S, base - S * .1, this.W + 2 * S, S * .35);
    g.fillStyle = '#f3dfbd'; g.fillRect(-S, base - S * 2.7, this.W + 2 * S, S * 2.7);
    g.fillStyle = '#dcc095'; g.fillRect(-S, base - S * .3, this.W + 2 * S, S * .3);
    // 屋根
    const y0 = Math.min(this.Y(top) - S, base - S * 2.6);
    g.fillStyle = '#8c3f35'; g.fillRect(-S, y0, this.W + 2 * S, base - S * 2.6 - y0);
    g.strokeStyle = '#74312a'; g.lineWidth = S * .06;
    for (let i = 0; i < 9; i++) { const y = base - S * (3.0 + i * .45); g.beginPath(); g.moveTo(-S, y); g.lineTo(this.W + S, y); g.stroke(); }
    g.fillStyle = '#5e2722'; g.fillRect(-S, base - S * 2.75, this.W + 2 * S, S * .2);
    // 明かりのついた窓
    for (const x of [doorX - S * 2.3, doorX + S * 2.3]) {
      g.fillStyle = '#6b4632'; g.fillRect(x - S * .72, base - S * 1.95, S * 1.44, S * 1.1);
      g.fillStyle = '#ffd978'; g.fillRect(x - S * .62, base - S * 1.85, S * 1.24, S * .9);
      g.fillStyle = '#6b4632'; g.fillRect(x - S * .03, base - S * 1.85, S * .06, S * .9); g.fillRect(x - S * .62, base - S * 1.43, S * 1.24, S * .06);
    }
    // 玄関。帰ると開いて、明かりがこぼれる
    g.fillStyle = '#5e3c2a'; g.fillRect(doorX - S * .72, base - S * 2.05, S * 1.44, S * 2.05);
    g.fillStyle = '#fff0b8'; g.fillRect(doorX - S * .6, base - S * 1.93, S * 1.2, S * 1.93);
    const w = S * 1.2 * (1 - open * .82);
    g.fillStyle = '#a5633d'; g.fillRect(doorX - S * .6, base - S * 1.93, w, S * 1.93);
    g.fillStyle = '#ffe7a0'; g.fillRect(doorX - S * .6 + w * .25, base - S * 1.7, w * .5, S * .6);
    g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(doorX - S * .6 + w * .85, base - S * .9, S * .06, 0, 7); g.fill();
    g.fillStyle = '#b9b2a8'; g.fillRect(doorX - S * .95, base - S * .06, S * 1.9, S * .5);
    // 玄関前へ伸びる明かり
    const light = g.createLinearGradient(0, base, 0, base + S * 3.2);
    light.addColorStop(0, `rgba(255,226,140,${.55 + .35 * open})`); light.addColorStop(1, 'rgba(255,226,140,0)');
    g.fillStyle = light;
    g.beginPath(); g.moveTo(doorX - S * .6, base); g.lineTo(doorX + S * .6, base); g.lineTo(doorX + S * (1.3 + open), base + S * 3.2); g.lineTo(doorX - S * (1.3 + open), base + S * 3.2); g.closePath(); g.fill();
  }

  // y が a〜b の線を1枚の帯として描く。左右方向の幅で描き、見た目と当たり判定を一致させる
  outline(co, a, b, real = 0) {
    const g = this.g, pts = [], side = this.cfg.ports.R;
    for (let y = a; ; y = Math.min(b, y + .2)) {
      pts.push([this.X(co.lineX(y) * (1 - real) + side * real), this.Y(y), co.halfWidth(y) * this.S]);
      if (y >= b) break;
    }
    g.beginPath();
    pts.forEach((q, i) => i ? g.lineTo(q[0] - q[2], q[1]) : g.moveTo(q[0] - q[2], q[1]));
    for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0] + pts[i][2], pts[i][1]);
    g.closePath();
  }

  strip(co, a, b, real = 0, alpha = 1, color = '#ffffff', edge = 1) {
    if (b <= a) return;
    const g = this.g;
    this.outline(co, a, b, real);
    g.lineJoin = 'round';
    g.globalAlpha = alpha * edge;
    g.strokeStyle = 'rgba(44,6,22,.85)'; g.lineWidth = this.S * .16; g.stroke();
    g.globalAlpha = alpha;
    g.fillStyle = color; g.fill();
    g.globalAlpha = 1;
  }

  drawBlink(co, f, t) {
    const g = this.g, S = this.S, b = co.blinkState(f, t);
    if (b.left > 0) this.strip(co, f.y0, f.y1, 0, .25 + .75 * b.alpha, '#d8f4ff');
    // 消えていても、線の場所は点線で分かる。もうすぐ戻るときは濃くする
    this.outline(co, f.y0, f.y1);
    g.setLineDash([S * .16, S * .14]);
    g.strokeStyle = b.left > 0 ? '#3aa7d8' : `rgba(216,244,255,${b.back < .4 ? 1 : .6})`;
    g.lineWidth = S * .06; g.stroke(); g.setLineDash([]);
  }

  drawCrumble(co, f, t, cell) {
    const g = this.g, S = this.S, n = Math.ceil((f.y1 - f.y0) / cell), fall = this.cfg.crumble.delay;
    let first = 0; // まだ踏んでいない最初のかけら
    while (first < n && f.touched[first] !== undefined) first++;
    this.strip(co, f.y0 + first * cell, f.y1, 0, 1, '#f1dfc4');
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const y0 = f.y0 + i * cell, ym = y0 + cell / 2, h = co.halfWidth(ym) * S;
      g.save();
      if (i < first) {
        const age = (t - f.touched[i]) / fall, drop = Math.max(0, age - 1);
        if (drop > 1) { g.restore(); continue; }
        // 揺れてから、小さくなって溶岩へ沈む
        const cx = this.X(co.lineX(ym)), cy = this.Y(ym), shake = age < 1 ? S * .05 * age : 0;
        g.translate(cx + Math.sin(this.time * 60 + i * 2) * shake, cy);
        g.rotate((i % 2 ? .5 : -.5) * drop); g.scale(1 - drop, 1 - drop); g.translate(-cx, -cy);
        this.strip(co, y0, Math.min(f.y1, y0 + cell), 0, 1 - drop, age < .5 ? '#e8cda8' : '#cfa57c');
      }
      // ひび
      const cx = this.X(co.lineX(ym)), y = this.Y(ym), d = i % 2 ? 1 : -1;
      g.strokeStyle = '#8d5a44'; g.lineWidth = S * .045;
      g.beginPath(); g.moveTo(cx - h * .85 * d, y); g.lineTo(cx - h * .25 * d, y - S * .08); g.lineTo(cx + h * .15 * d, y + S * .07); g.lineTo(cx + h * .55 * d, y - S * .02); g.stroke();
      g.restore();
    }
  }

  drawSideCar(game, r, alpha) {
    const g = this.g, S = this.S, c = this.cfg.car;
    const car = game.course.carAt(r, game.t);
    if (!car.warn) return;
    const y = this.Y(r.y);
    g.globalAlpha = alpha;

    // 影：車より先に道へ伸びてくる
    const nose = car.x + car.dir * c.length / 2, tip = nose + car.dir * c.shadowLength;
    const grad = g.createLinearGradient(this.X(nose), 0, this.X(tip), 0);
    grad.addColorStop(0, 'rgba(20,4,24,.85)'); grad.addColorStop(1, 'rgba(20,4,24,.35)');
    g.fillStyle = grad;
    const sh = c.width * S;
    g.fillRect(this.X(Math.min(nose, tip)), y - sh / 2, c.shadowLength * S, sh);

    this.carBody(this.X(car.x), y, car.dir > 0 ? 0 : Math.PI, '#2f7fd6', '#5aa5f0');
    g.globalAlpha = 1;
  }

  drawLaneCar(car, alpha) {
    const g = this.g, S = this.S, c = this.cfg.car;
    const nose = car.y + car.dir * c.length / 2, tip = nose + car.dir * c.shadowLength;
    if (Math.max(this.Y(car.y), this.Y(tip)) < -S * 2 || Math.min(this.Y(car.y), this.Y(tip)) > this.H + S * 2) return;
    g.globalAlpha = alpha;
    const grad = g.createLinearGradient(0, this.Y(nose), 0, this.Y(tip));
    grad.addColorStop(0, 'rgba(20,4,24,.85)'); grad.addColorStop(1, 'rgba(20,4,24,.35)');
    g.fillStyle = grad;
    g.fillRect(this.X(car.x) - c.width * S / 2, this.Y(Math.max(nose, tip)), c.width * S, c.shadowLength * S);
    const [col, roof] = [['#2f9e6e', '#63cfa0'], ['#e8edf2', '#ffffff'], ['#7a4fc0', '#a883e6']][car.id % 3];
    this.carBody(this.X(car.x), this.Y(car.y), car.dir > 0 ? -Math.PI / 2 : Math.PI / 2, col, roof);
    g.globalAlpha = 1;
  }

  // 画面の外から来る車の警告。夕闇より手前に描く
  drawWarnings(game, top, bottom) {
    const c = this.cfg.car, w = this.cfg.view.widthM / 2;
    if (game.state !== 'play') return;
    for (const r of game.course.roads) {
      const car = game.course.carAt(r, game.t), nose = car.x + car.dir * c.length / 2;
      if (car.warn && car.eta > 0 && Math.abs(nose) > w) this.sign(this.X(-car.dir * (w - .6)), this.Y(r.y));
    }
    for (const car of game.traffic) {
      const nose = car.y + car.dir * c.length / 2;
      if (car.eta > this.cfg.lanes.signTime) continue;
      if (car.dir > 0 && nose < bottom) this.sign(this.X(car.x), this.H - this.S * 1.5);
      if (car.dir < 0 && nose > top) this.sign(this.X(car.x), this.S * 2);
    }
  }

  sign(x, y) {
    if (Math.floor(this.time * 10) % 2) return;
    const g = this.g, S = this.S, k = S * .42;
    g.fillStyle = '#ffe14a';
    g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k, y + k * .8); g.lineTo(x - k, y + k * .8); g.closePath(); g.fill();
    g.fillStyle = '#3a0d1a';
    g.fillRect(x - S * .05, y - k * .4, S * .1, k * .65);
    g.fillRect(x - S * .05, y + k * .4, S * .1, S * .1);
  }

  // 車体（右向きが angle = 0）
  carBody(x, y, angle, col, roof) {
    const g = this.g, S = this.S, c = this.cfg.car;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(S, S);
    const L = c.length / 2, W = c.width / 2;
    const box = (x, y0, w, h, r0, fill) => {
      g.fillStyle = fill; g.beginPath();
      g.moveTo(x + r0, y0); g.arcTo(x + w, y0, x + w, y0 + h, r0); g.arcTo(x + w, y0 + h, x, y0 + h, r0);
      g.arcTo(x, y0 + h, x, y0, r0); g.arcTo(x, y0, x + w, y0, r0); g.fill();
    };
    box(-L * .7, -W - .06, .45, W * 2 + .12, .06, '#1c1420');
    box(L * .35, -W - .06, .45, W * 2 + .12, .06, '#1c1420');
    box(-L, -W, L * 2, W * 2, .28, '#1c1420');
    box(-L + .05, -W + .05, L * 2 - .1, W * 2 - .1, .24, col);
    box(-L * .62, -W + .16, L * 1.25, W * 2 - .32, .18, '#17304f');
    box(-L * .42, -W + .2, L * .75, W * 2 - .4, .12, roof);
    box(L - .2, -W + .1, .16, .26, .06, '#fff3a8');
    box(L - .2, W - .36, .16, .26, .06, '#fff3a8');
    g.restore();
  }

  drawDust(dt) {
    const g = this.g;
    this.dust = this.dust.filter(d => (d.life -= dt) > 0);
    g.fillStyle = '#fff1d6';
    for (const d of this.dust) {
      d.x += d.vx * dt; d.y += d.vy * dt;
      g.globalAlpha = Math.min(1, d.life * 3);
      g.beginPath(); g.arc(this.X(d.x), this.Y(d.y), this.S * (.05 + d.life * .22), 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }

  // 黄色い帽子と赤いランドセルの後ろ姿。足元が当たり判定の位置
  drawKid(game, dt, hold, real) {
    const g = this.g, c = this.cfg, p = game.p, S = this.S * 1.12;
    this.walk += p.v * dt * 5.8;
    this.squash += -this.squash * Math.min(1, dt * 14);
    let lift = 0;
    if (p.air) {
      const u = p.airT / (p.big ? c.home.jumpTime : c.jump.time);
      lift = 4 * u * (1 - u) * (p.big ? c.home.jumpHeight : c.jump.height);
    }
    if (game.cleared) lift = game.clearT > .3 && game.clearT < 1.3 ? Math.abs(Math.sin((game.clearT - .3) * Math.PI * 2)) * .3 : 0; // うれしくて跳ねる
    else if (real && game.reason !== 'dark') lift = Math.max(0, Math.sin(Math.min(1, game.failT / .28) * Math.PI)) * .45; // あちっ
    const moving = p.v > .2 && !p.air && !real;
    const danger = game.safe.on && !real ? 1 : real || p.air ? 0 : Math.max(0, game.danger - .4) / .6;
    const lean = -Math.sign(p.off) * danger * -.35 + (danger ? Math.sin(this.time * 38) * .1 * danger : 0);

    g.save();
    g.translate(this.X(p.x), this.Y(p.y));
    g.fillStyle = 'rgba(30,5,25,.4)';
    g.beginPath(); g.ellipse(0, 0, S * .3 * (1 - lift * .3), S * .13 * (1 - lift * .3), 0, 0, 7); g.fill();
    g.translate(0, -lift * S);
    g.rotate(lean);
    g.scale(S * (1 + this.squash * .5), S * (1 - this.squash * .6));

    const swing = moving ? Math.sin(this.walk) : 0, bob = moving ? Math.abs(Math.cos(this.walk)) * .05 : 0;
    const limb = (x0, y0, x1, y1, w, col) => {
      g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    };
    const disc = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    // 足
    for (const s of [-1, 1]) {
      const up = p.air ? .1 : Math.max(0, swing * s) * .15;
      limb(s * .1, -.32, s * .1, -.12 - up, .12, '#f2c199');
      limb(s * .1, -.05 - up, s * .1, -.04 - up, .15, '#fff'); limb(s * .1, -.02 - up, s * .1, -.02 - up, .13, '#2b4c9b');
    }
    g.translate(0, -bob);
    // 腕：危ないほど大きく広げる
    const arms = p.air || (game.cleared && game.clearT < 1.3) ? 1 : danger;
    for (const s of [-1, 1]) {
      const a = arms ? .25 + .55 * arms : 0;
      limb(s * .22, -.66, s * (.32 + .2 * arms), -.45 - a * .5 + (arms ? 0 : swing * s * .08), .11, '#f2c199');
    }
    limb(-.13, -.36, .13, -.36, .2, '#27407e');            // ズボン
    limb(-.12, -.6, .12, -.6, .3, '#f7f7fb');               // シャツ
    // ランドセル
    g.fillStyle = '#7e0f1d'; g.fillRect(-.235, -.8, .47, .46);
    g.fillStyle = '#d9263a'; g.fillRect(-.2, -.8, .4, .42);
    g.fillStyle = '#ee4457'; g.fillRect(-.2, -.8, .4, .25);
    g.fillStyle = '#ffd34d'; g.fillRect(-.04, -.55, .08, .07);
    // 頭と帽子
    disc(0, -.93, .19, .17, '#3b2420');
    disc(0, -.98, .29, .14, '#d99a10');
    disc(0, -1.0, .27, .12, '#ffcf26');
    disc(0, -1.06, .2, .16, '#ffdf50');
    g.restore();

    if (game.safe.on && !real) { // 残り歩数
      const x = this.X(p.x), y = this.Y(p.y) - S * 1.55;
      g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(x, y, S * .34, 0, 7); g.fill();
      g.fillStyle = '#3a0d1a'; g.font = `800 ${S * .46}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(Math.max(1, game.safeLeft), x, y + S * .02); g.textBaseline = 'alphabetic';
    }
    if (real >= 1 && !game.cleared && game.failT > .4) {
      g.fillStyle = '#fff'; g.font = `700 ${S * .5}px sans-serif`; g.textAlign = 'center';
      g.fillText('…', this.X(p.x) + S * .55, this.Y(p.y) - S * 1.15);
    }
  }

  // 夕焼けの光と、後ろから迫る夕闇
  drawLight(game, real) {
    const g = this.g, S = this.S, d = this.cfg.dark;
    const sky = g.createLinearGradient(0, 0, 0, this.H * .4);
    sky.addColorStop(0, real ? 'rgba(255,150,70,.45)' : 'rgba(255,170,60,.28)'); sky.addColorStop(1, 'rgba(255,150,70,0)');
    g.fillStyle = sky; g.fillRect(0, 0, this.W, this.H * .4);

    const y = this.Y(game.darkY), wave = i => Math.sin(i * 1.3 + this.time * 2) * .16 + Math.sin(i * 2.9 - this.time * 3) * .08;
    for (const [off, col] of [[.75, 'rgba(38,18,84,.4)'], [.35, 'rgba(26,12,66,.65)'], [0, '#0e0830']]) {
      if (y - S * (off + .3) > this.H) continue;
      g.fillStyle = col;
      g.beginPath(); g.moveTo(0, this.H + S);
      for (let i = 0; i <= 16; i++) g.lineTo(this.W * i / 16, y - S * (off + wave(i + off * 9)));
      g.lineTo(this.W, this.H + S); g.closePath(); g.fill();
    }
    if (game.cleared) return;
    const near = 1 - Math.max(0, Math.min(1, (game.darkGap - .5) / d.warnRange));
    if (near > 0 && game.state !== 'ready') {
      const v = g.createLinearGradient(0, 0, this.W, 0), a = near * (.55 + .15 * Math.sin(this.time * 9));
      for (const [k, o] of [[0, a], [.3, 0], [.7, 0], [1, a]]) v.addColorStop(k, `rgba(14,8,48,${o})`);
      g.fillStyle = v; g.fillRect(0, 0, this.W, this.H);
    }
  }
};
