// 指とキーの入力。hold = 押しているか、takeSteer = 横移動、onPress = 押した瞬間、onFlick = 上フリック
HK.Input = class {
  constructor(el, cfg, { onPress, onFlick }) {
    this.cfg = cfg;
    this.onPress = onPress;
    this.onFlick = onFlick;
    this.pointers = new Map();
    this.keys = new Set();
    this.dx = 0; // 前回からの指の横移動(px)

    el.addEventListener('pointerdown', e => {
      if (e.button > 0 || e.target.closest('button, a')) return;
      this.pointers.set(e.pointerId, { x: e.clientX, trail: [[e.timeStamp, e.clientY, e.clientX]], fired: false, upAt: 0 });
      this.onPress();
    });
    // ブラウザがまとめた途中の動きも見て、速いフリックを取りこぼさない
    addEventListener('pointermove', e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      this.dx += e.clientX - p.x;
      p.x = e.clientX;
      for (const m of list.length ? list : [e]) this.track(p, m);
    });
    const release = e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      if (e.type === 'pointerup') this.track(p, e);
      this.pointers.delete(e.pointerId);
    };
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);

    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!['Space', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Space') { this.keys.add('Space'); this.onPress(); }
      else if (e.code === 'ArrowUp') this.onFlick();
      else this.keys.add(e.code);
    });
    addEventListener('keyup', e => {
      if (this.keys.delete(e.code)) e.preventDefault();
    });

    addEventListener('blur', () => this.clear());

    // スクロール、拡大、文字選択、長押しメニューを止める
    const stop = e => { if (!e.target.closest || !e.target.closest('button, a')) e.preventDefault(); };
    for (const type of ['touchstart', 'touchmove', 'touchend']) document.addEventListener(type, stop, { passive: false });
    for (const type of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'gesturechange', 'dblclick'])
      document.addEventListener(type, e => e.preventDefault(), { passive: false });
    addEventListener('wheel', e => e.preventDefault(), { passive: false });
  }

  get hold() { return this.pointers.size > 0 || this.keys.has('Space'); }

  // 前回からの横移動をメートルで返す
  takeSteer(dt, metersPerPx) {
    const key = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    const s = this.dx * metersPerPx + key * this.cfg.player.keySpeed * dt;
    this.dx = 0;
    return s;
  }

  clear() { this.dx = 0; this.pointers.clear(); this.keys.clear(); }

  track(p, e) {
    const f = this.cfg.flick, now = e.timeStamp;
    const last = p.trail[p.trail.length - 1];
    // 静止中はイベントが来ない。最後の位置に直前まで居たとみなし、フリックの起点を失わないようにする
    if (last && now - last[0] > 16) p.trail.push([now - 16, last[1], last[2]]);
    if (last && e.clientY < last[1] - 0.5) {
      if (p.fired && now - p.upAt > f.rearm * 1000) { p.fired = false; p.trail = [[now - 16, last[1], last[2]]]; }
      p.upAt = now;
    } else if (last && e.clientY > last[1] + 2) {
      p.fired = false; // 指を下げたら、次のフリックを受け付ける
      p.trail = [];
    }
    p.trail.push([now, e.clientY, e.clientX]);
    while (p.trail.length > 1 && now - p.trail[0][0] > f.window * 1000) p.trail.shift();
    if (p.fired) return;
    const up = p.trail[0][1] - e.clientY, side = Math.abs(e.clientX - p.trail[0][2]);
    if (up >= f.distance && up > side) { p.fired = true; p.upAt = now; this.onFlick(); }
  }
};
