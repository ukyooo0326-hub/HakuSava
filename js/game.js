// ゲームの進行。経過時間だけで動き、起きたことを events に積む（音と演出は main.js 側）。
HK.Game = class {
  constructor(cfg, mode = 'endless') { this.cfg = cfg; this.mode = mode; this.reset(); }

  reset(seed = Math.floor(Math.random() * 1e9)) {
    const c = this.cfg;
    this.state = 'ready';     // ready → play → fail か clear → result
    this.course = new HK.Course(c, seed, this.mode);
    this.course.update(0);
    this.t = 0;
    this.playT = 0;           // 歩き始めてからの時間
    this.failT = 0;
    this.clearT = 0;
    this.cleared = false;
    this.reason = '';
    this.darkY = c.dark.start;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboT = 0;
    this.traffic = [];        // 車道の車 {lane, x, y, dir, speed}
    this.wait = { a: 0.5, b: 1.2 };
    this.wasHold = false;
    this.safe = { used: false, on: false, dist: 0 }; // 「3歩までセーフ！」
    this.zone = 0;
    this.slow = 0;
    this.events = [];
    const x = c.ports.R;
    this.p = { x, tx: x, y: 0, v: 0, air: false, big: false, airT: 0, offT: 0, cool: 0, buffer: 0, off: 0, step: 0, foot: 0 };
  }

  get distance() { return Math.max(0, Math.floor(this.p.y)); }
  // 家まで帰るモードの成績
  get remain() { return Math.max(0, Math.ceil(this.course.goal - this.p.y)); }
  get margin() { return Math.max(0, Math.floor(this.cfg.home.curfew - this.playT)); }
  get stars() {
    const h = this.cfg.home;
    return this.cleared ? 1 + (this.margin >= h.starMargin) + (this.maxCombo >= h.starCombo) : 0;
  }
  get darkGap() { return this.p.y - this.darkY; }
  // 線の中心からここまで離れても落ちない
  get reach() { return this.course.halfWidth(this.p.y) + this.cfg.line.footMargin; }
  get safeLeft() { const s = this.cfg.safe; return Math.max(0, s.steps - Math.floor(this.safe.dist / s.stepLength)); }
  // 0 = 線の中心、1 = 落ちる寸前
  get danger() {
    return Math.min(1, Math.abs(this.p.off) / this.reach);
  }

  jump() { if (this.state === 'play') this.p.buffer = this.cfg.jump.buffer; }

  // steer は前回からの横移動の指示(m)。dt は実際の経過秒数。
  // 細かく等分するので端末のfpsで挙動が変わらない
  update(dt, hold, steer = 0) {
    if (this.state === 'ready') { this.t += dt; if (hold) this.state = 'play'; else return; }
    if (this.state === 'fail') {
      this.failT += dt;
      if (this.failT >= this.cfg.fail.standTime) this.state = 'result';
      return;
    }
    if (this.state === 'clear') {
      this.clearT += dt;
      if (this.clearT >= this.cfg.home.clearTime) this.state = 'result';
      return;
    }
    if (this.state !== 'play') return;
    if (this.slow > 0) { this.slow -= dt; dt *= this.cfg.car.slowRate; }
    if (hold && !this.wasHold) this.p.tx = this.p.x; // 押した位置を基準にするので、どこを押してもよい
    this.wasHold = hold;
    const n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n && this.state === 'play'; i++) this.step(dt / n, hold, steer / n);
  }

  step(dt, hold, steer) {
    const c = this.cfg, p = this.p, co = this.course;
    const x0 = p.x, y0 = p.y, t0 = this.t;
    this.t += dt;
    this.playT += dt;
    if (p.big) return this.stepBigJump(dt);
    p.buffer -= dt;
    p.cool -= dt;

    if (!p.air && p.buffer > 0 && p.cool <= 0) {
      p.air = true; p.airT = 0; p.buffer = 0; p.offT = 0;
      if (co.goal && p.y > co.goal - c.home.launch) {
        p.big = true; p.from = { x: p.x, y: p.y };
        this.events.push({ type: 'bigJump' });
        return;
      }
      this.events.push({ type: 'jump' });
    }

    if (p.air) {
      p.airT += dt;
      p.y += c.jump.speed * dt;
      if (hold) this.chase(dt, steer);
      if (p.airT >= c.jump.time) {
        p.air = false; p.airT = 0; p.cool = c.jump.cooldown; p.step = 0;
        p.v = hold ? c.player.walkSpeed : 0;
        this.events.push({ type: 'land' });
      }
    } else {
      const max = c.player.walkSpeed;
      p.v = hold ? Math.min(max, p.v + max * dt / c.player.startTime)
                 : Math.max(0, p.v - max * dt / c.player.stopTime);
      p.y += p.v * dt;
      if (hold) this.chase(dt, steer);
      p.step += p.v * dt;
      if (p.step >= c.player.stepLength) {
        p.step -= c.player.stepLength; p.foot ^= 1;
        this.events.push({ type: 'step', foot: p.foot });
      }
    }
    p.off = p.x - co.lineX(p.y);
    co.update(p.y);

    this.stepDark(dt);
    this.stepBlink(t0);
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    this.stepCars(x0, t0);
    if (this.state === 'play') this.stepTraffic(dt, y0);
    if (this.state !== 'play') return;

    const zone = co.zoneAt(p.y);
    if (zone !== this.zone) { this.zone = zone; this.events.push({ type: 'zone', zone: co.mode.zones[zone] }); }
    this.stepFoot(dt, Math.abs(p.x - x0) + p.y - y0);
  }

  // 足元に線があるか。最初の1回だけ「3歩までセーフ！」になる
  stepFoot(dt, moved) {
    const p = this.p, s = this.safe, c = this.cfg;
    if (s.on) {
      const left = this.safeLeft;
      s.dist += moved;
      if (this.safeLeft < left && this.safeLeft > 0) this.events.push({ type: 'safeStep', left: this.safeLeft });
    }
    if (p.air) return;
    const on = Math.abs(p.off) <= this.reach && this.course.solid(p.y, this.t);
    if (on) {
      p.offT = 0;
      if (this.course.touch(p.y, this.t)) this.events.push({ type: 'crack' });
      if (s.on) { s.on = false; this.events.push({ type: 'saved' }); }
      return;
    }
    p.offT += dt;
    if (s.on) {
      if (s.dist >= c.safe.steps * c.safe.stepLength) this.fail('lava');
    } else if (p.offT > c.jump.coyote) {
      if (s.used) return this.fail('lava');
      s.used = s.on = true;
      this.slow = c.safe.slowTime;
      this.events.push({ type: 'safe' });
    }
  }

  // 指を追いかける。線の上では、中心へほんの少しだけ寄せる
  chase(dt, steer) {
    const c = this.cfg.player, p = this.p, edge = 3.3;
    p.tx = Math.max(-edge, Math.min(edge, p.tx + steer * c.gain));
    const d = this.course.lineX(p.y) - p.x, a = (this.safe.on ? this.cfg.safe.pull : c.assist) * dt;
    const help = this.safe.on || Math.abs(d) < this.reach ? Math.max(-a, Math.min(a, d)) : 0;
    p.tx += help;
    const m = c.chaseSpeed * dt, go = (p.tx - p.x) * (1 - Math.exp(-dt / c.chaseTime));
    p.x += help + Math.max(-m, Math.min(m, go));
  }

  // 車道の車。主人公から一定の距離に現れ、決まった間隔で通り過ぎる
  stepTraffic(dt, y0) {
    const L = this.cfg.lanes, c = this.cfg.car, p = this.p, r = this.cfg.player.radius;
    const hitX = c.width / 2 + r, hitY = c.length / 2 + r;
    const fast = this.course.scale(p.y, this.cfg.endless.laneSpeed);
    let period = null;
    for (const key of ['a', 'b']) {
      const lane = L[key];
      if (this.wait[key] > 0) this.wait[key] -= dt;
      if (this.wait[key] <= 0) period = period || this.course.traffic(p.y + 5);
      if (this.wait[key] <= 0 && period[key]) {
        this.wait[key] = period[key];
        const speed = lane.speed * fast;
        this.traffic.push({ lane: key, x: lane.x, y: p.y - lane.dir * speed * lane.spawnTime, dir: lane.dir, speed, eta: 99, honked: false, id: (this.carId = (this.carId || 0) + 1) });
      }
    }
    for (const car of this.traffic) {
      const before = (car.y - y0) * car.dir;
      car.y += car.dir * car.speed * dt;
      const rel = (car.y - p.y) * car.dir;   // 負 = これから来る
      car.eta = -rel / car.speed;
      // 白線がこの車線へ入る場所の近くにいるときだけ鳴らす
      if (!car.honked && car.eta < L.warnTime && car.eta > 0) {
        car.honked = true;
        let into = false;
        for (let d = 0; d < 6; d += 0.5) into = into || Math.abs(this.course.lineX(p.y + d) - car.x) < hitX;
        if (into) this.events.push({ type: 'honk', pan: car.x / 4, near: 0.8 });
      }
      const dx = Math.abs(p.x - car.x);
      if (dx < hitX && Math.abs(rel) < hitY) return this.fail('car');
      if (before < 0 && rel >= 0 && dx - hitX < L.nearMiss) this.near();
    }
    this.traffic = this.traffic.filter(car => (car.y - p.y) * car.dir < 20 && !(this.course.goal && car.y > this.course.goal + 2));
  }

  near() {
    this.combo++;
    this.comboT = this.cfg.car.comboTime;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.slow = this.cfg.car.slowTime;
    this.events.push({ type: 'near', combo: this.combo });
  }

  // 玄関への大ジャンプ。跳んだら必ず届き、もう失敗しない
  stepBigJump(dt) {
    const p = this.p, h = this.cfg.home, door = this.course.goal + h.yard;
    p.airT += dt;
    const u = Math.min(1, p.airT / h.jumpTime);
    p.x = p.from.x + (this.course.lineX(door) - p.from.x) * u;
    p.y = p.from.y + (door - p.from.y) * u;
    if (u < 1) return;
    p.air = p.big = false; p.v = 0; p.off = 0;
    this.safe.on = false;
    this.cleared = true;
    this.state = 'clear';
    this.events.push({ type: 'land' }, { type: 'home' });
  }

  // 近くの線が消え始めたら知らせる
  stepBlink(t0) {
    const co = this.course, fade = this.cfg.blink.fade;
    for (const f of co.features) {
      if (f.y0 > this.p.y + 5) break;
      if (f.type !== 'blink' || f.y1 < this.p.y) continue;
      if (co.blinkState(f, t0).left > fade && co.blinkState(f, this.t).left <= fade) this.events.push({ type: 'fade' });
    }
  }

  stepDark(dt) {
    const d = this.cfg.dark, p = this.p;
    this.darkY += Math.min(d.maxSpeed, d.speed + d.speedPerM * p.y) * dt;
    this.darkY = Math.max(this.darkY, p.y - d.maxLag);
    if (this.darkY >= p.y) this.fail('dark');
  }

  stepCars(x0, t0) {
    const c = this.cfg.car, p = this.p, r = this.cfg.player.radius;
    const hitY = c.width / 2 + r;
    for (const road of this.course.roads) {
      const dy = p.y - road.y;
      if (dy < -c.honkRange) break;
      if (dy > 6) continue;
      const car = this.course.carAt(road, this.t);
      if (car.warn && car.eta > 0 && road.honked !== car.n) {
        road.honked = car.n;
        this.events.push({ type: 'honk', pan: -car.dir * 0.8, near: 1 - Math.min(1, Math.abs(dy) / c.honkRange) });
      }
      const rel = car.x - p.x;
      if (Math.abs(rel) < c.length / 2 + r && Math.abs(dy) < hitY) return this.fail('car');
      const prev = this.course.carAt(road, t0);
      const gap = Math.abs(dy) - hitY;
      // 車が真横を通り過ぎた瞬間に、近ければ「ギリギリ」。1つの横道で1回だけ
      if (!road.scored && prev.n === car.n && (prev.x - x0) * rel <= 0 && gap >= 0 && gap < c.nearMiss) {
        road.scored = true;
        this.near();
      }
    }
  }

  fail(reason) {
    this.state = 'fail';
    this.reason = reason;
    this.failT = 0;
    this.events.push({ type: 'fail', reason });
  }

  get canRetry() {
    return this.state === 'result' || (this.state === 'fail' && this.failT >= this.cfg.fail.retryLock);
  }
};
