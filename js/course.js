// 道：部品をつなぎ（エンドレスはランダムに、家まで帰るは決まった順に）、白線の形、切れ目、車の位置を答える。描画や入力には依存しない
HK.random = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

HK.Course = class {
  constructor(cfg, seed, mode = 'endless') {
    this.cfg = cfg;
    this.mode = cfg[mode];       // cfg.endless か cfg.home
    this.goal = this.mode.goal || 0; // 線の終わり。0 = 終わらない
    this.plan = this.goal ? this.mode.zones.map(z => z.kinds.slice()) : null;
    this.rnd = HK.random(seed);
    this.port = 'R';     // 右側スタート
    this.parts = [];     // {y0, y1, name, kind}
    this.nodes = [{ y: -20, x: cfg.ports.R }]; // 白線が通る点
    this.features = [];  // 線の仕掛け {type: gap | blink | crumble, y0, y1, ...}。重ならず、手前から順に並ぶ
    this.roads = [];     // 横道 {y, period, offset, speed, id, ...}
    this.end = -20;
    this.last = '';
    this.push({ kind: 'plain' }, this.straight(28));
  }

  // 難しさ 0〜1
  level(y) { return Math.max(0, Math.min(1, y / this.mode.rampM)); }
  // 難しさに応じて 1 → max へ変わる倍率
  scale(y, max) { return 1 + (max - 1) * this.level(y); }
  halfWidth(y) { return this.cfg.line.halfWidth * this.scale(y, this.cfg.endless.lineWidth); }
  // 何番目の区間か。背景は mode.zones[番号]
  zoneAt(y) { return Math.max(0, Math.min(this.mode.zones.length - 1, Math.floor(y / this.cfg.zoneM))); }
  themeAt(y) { return this.mode.zones[this.zoneAt(y)].theme; }

  straight(length) { return { length, path: [[length, this.cfg.ports[this.port]]] }; }

  push(def, p) {
    const e = this.cfg.endless, y0 = this.end;
    this.parts.push({ y0, y1: y0 + p.length, name: def.name || '', kind: def.kind });
    for (const [at, x] of p.path) this.nodes.push({ y: y0 + at, x });
    for (const f of p.features || []) this.features.push({ ...f, y0: y0 + f.y0, y1: y0 + f.y1, touched: [] });
    for (const [at, period, offset] of p.cars || []) {
      const y = y0 + at;
      this.roads.push({
        y, offset, id: Math.round(y * 10), honked: null, scored: false,
        period: period * this.scale(y, e.sidePeriod), speed: this.cfg.car.speed * this.scale(y, e.sideSpeed),
      });
    }
    this.end += p.length;
    if (p.to) this.port = p.to;
  }

  build(def) {
    this.push(def, def.make({ cfg: this.cfg, from: this.port, x: this.cfg.ports[this.port], lv: this.level(this.end), rnd: this.rnd }));
  }

  // 家まで帰る：決まった順に置き、区間の残りは普通の線で埋める。最後は線のない玄関前
  follow() {
    const zone = this.zoneAt(this.end + 0.01), kind = this.plan[zone].shift();
    if (kind) return this.build(HK.PARTS.find(d => d.kind === kind));
    const left = (zone + 1) * this.cfg.zoneM - this.end;
    if (this.end < this.goal) {
      const last = zone === this.plan.length - 1;
      return this.push({ kind: 'plain', name: last ? '線の終わりで大ジャンプ' : '' }, this.straight(left));
    }
    this.push({ kind: 'yard' }, { ...this.straight(100), features: [{ type: 'gap', y0: 0, y1: 100 }] });
  }

  // 今の立ち位置と距離に合う部品を選ぶ。同じ種類は続けない
  pick() {
    const y = this.end, list = HK.PARTS.filter(d => y >= d.min && d.kind !== this.last);
    // 出始めたばかりの仕掛けは少し出やすくする
    const w = d => d.weight * (y - d.min < 60 && d.min > 0 ? 1.8 : 1);
    let r = this.rnd() * list.reduce((s, d) => s + w(d), 0);
    const def = list.find(d => (r -= w(d)) <= 0) || list[0];
    this.last = def.kind;
    this.build(def);
  }

  // 前方を作り、通り過ぎた分を捨てる
  update(y) {
    while (this.end < y + 40) this.goal ? this.follow() : this.pick();
    const old = y - 20;
    while (this.parts[0].y1 < old) this.parts.shift();
    while (this.nodes[1].y < old) this.nodes.shift();
    while (this.features.length && this.features[0].y1 < old) this.features.shift();
    while (this.roads.length && this.roads[0].y < old) this.roads.shift();
  }

  partAt(y) {
    for (const p of this.parts) if (y < p.y1) return p;
    return this.parts[this.parts.length - 1];
  }

  // 白線の中心。道は動かない。どの点でも線はまっすぐ上を向く
  lineX(y) {
    const ns = this.nodes;
    let i = 1;
    while (i < ns.length - 1 && ns[i].y < y) i++;
    const a = ns[i - 1], b = ns[i];
    const u = Math.max(0, Math.min(1, (y - a.y) / (b.y - a.y)));
    return a.x + (b.x - a.x) * (1 - Math.cos(u * Math.PI)) / 2;
  }

  featureAt(y, margin = 0) {
    for (const f of this.features) {
      if (f.y0 > y) break;
      if (y > f.y0 + margin && y < f.y1 - margin) return f;
    }
    return null;
  }

  // 点滅の状態。left = 消えるまで（消えている間は 0）、alpha = 見た目の濃さ
  blinkState(f, t) {
    const b = this.cfg.blink, phase = (((t - f.offset) % b.period) + b.period) % b.period;
    const left = Math.max(0, (f.on || b.on) - phase);
    return { left, alpha: Math.min(1, left / b.fade), back: b.period - phase };
  }

  // 崩れる線を踏む。今いるかけらと、その手前が崩れ始める
  touch(y, t) {
    const f = this.featureAt(y);
    if (!f || f.type !== 'crumble') return false;
    const i = Math.floor((y - f.y0) / this.cfg.crumble.cell);
    if (f.touched[i] !== undefined) return false;
    for (let k = 0; k <= i; k++) if (f.touched[k] === undefined) f.touched[k] = t;
    return true;
  }

  // その場所に、今、線があるか
  solid(y, t) {
    const f = this.featureAt(y, 0);
    if (!f) return true;
    const m = this.cfg.line.footMargin;
    if (f.type === 'gap') return y < f.y0 + m || y > f.y1 - m;
    if (f.type === 'blink') return this.blinkState(f, t).left > 0;
    const at = f.touched[Math.floor((y - f.y0) / this.cfg.crumble.cell)];
    return at === undefined || t - at < this.cfg.crumble.delay;
  }

  // 車道の車の間隔。0 = 車が来ない。横道のある部品では止める
  traffic(y) {
    const e = this.cfg.endless, L = this.cfg.lanes, p = this.partAt(y);
    if (y < e.trafficFrom || p.kind === 'side' || p.kind === 'sideJump') return { a: 0, b: 0 };
    const k = this.scale(y, e.lanePeriod) * (1 + L.jitter * (this.rnd() - 0.5) * 2);
    const near = d => this.goal && y > this.goal - d; // 家の前には車が来ない
    return { a: near(this.mode.stopA) ? 0 : L.periodA * k, b: near(this.mode.stopB) ? 0 : L.periodB * k };
  }

  // 横道で、時刻 t に一番近い車。x は道の中央を 0 とした位置、eta は中央を通るまでの秒数
  carAt(road, t) {
    let n = Math.round((t - road.offset) / road.period);
    // 予告は次の車が優先
    const nextEta = road.offset + (n + 1) * road.period - t;
    if (nextEta < this.cfg.car.warnTime) n++;
    const eta = road.offset + n * road.period - t;
    const h = Math.sin((n + 1) * 127.1 + road.id * 3.7) * 43758.5453;
    const dir = h - Math.floor(h) < 0.5 ? -1 : 1;
    return { n, eta, dir, x: -dir * eta * road.speed, warn: eta < this.cfg.car.warnTime && eta > -1 };
  }
};
