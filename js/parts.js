// 道の部品（約10m）。
// クリアできることを保つための約束：
//  - 部品は安全な立ち位置（config の ports）で始まり、ports で終わる。端の1m以上は普通の線にする
//  - 立ち止まれない場所（車線の上、点滅、崩れる線）は、1回で歩き抜けられる長さにする
//  - 切れ目は1回のジャンプで越えられ、次の切れ目までに着地できる
// min: 登場し始める距離(m)  weight: 出やすさ
HK.PARTS = (() => {
  const laneX = (cfg, from, to) => (from === 'R' || to === 'R' ? cfg.lanes.b.x : cfg.lanes.a.x);
  // 路肩では、車に当たらない範囲で車道側へ少しだけ曲げられる
  const sway = from => ({ R: -0.4, L: 0.4, C: 0 })[from];
  const other = o => (o.from === 'C' ? (o.rnd() < 0.5 ? 'R' : 'L') : 'C');
  const gap = (y, len) => ({ type: 'gap', y0: y, y1: y + len });
  const crumble = (y0, y1) => ({ type: 'crumble', y0, y1 });
  const blink = (o, y0, y1) => ({ type: 'blink', y0, y1, offset: o.rnd() * o.cfg.blink.period });
  const crossing = (o, bits) => {
    const to = other(o);
    return { to, length: 10, path: [[1, o.x], [7.5, o.cfg.ports[to]], [10, o.cfg.ports[to]]], ...bits };
  };

  return [
    { kind: 'curve', name: '車道へはみ出し', min: 0, weight: 3, make: o => {
      const lane = laneX(o.cfg, o.from, o.from === 'C' ? other(o) : 'C');
      return { length: 11, path: [[1, o.x], [5.5, lane], [10, o.x], [11, o.x]] };
    } },
    { kind: 'cross', name: '車道を横断', min: 12, weight: 3, make: o => crossing(o) },
    { kind: 'jump', name: '切れ目', min: 10, weight: 2, make: o => ({
      length: 10, path: [[10, o.x]], features: [gap(2.5, 1.1 + 0.2 * o.lv), gap(6.3, 1.1 + 0.2 * o.lv)] }) },
    { kind: 'side', name: '横から車', min: 25, weight: 2.5, make: o => ({
      length: 10, path: [[10, o.x]], cars: [[5, 3.6, o.rnd() * 3.6]] }) },
    { kind: 'blink', name: '点滅', min: 40, weight: 2.5, make: o => ({
      length: 10, path: [[10, o.x]], features: [blink(o, 1.6, 4.2), blink(o, 5.8, 8.4)] }) },
    { kind: 'crumble', name: '崩れる線', min: 65, weight: 2.5, make: o => ({
      length: 10, path: [[1.5, o.x], [3.8, o.x + sway(o.from)], [6, o.x], [8.2, o.x + sway(o.from)], [10, o.x]],
      features: [crumble(1.5, 8.5)] }) },
    { kind: 'broken', name: 'ちぎれた線', min: 90, weight: 2.5, make: o => {
      const g = 1.15 + 0.25 * o.lv, s = sway(o.from);
      return { length: 11, path: [[1.5, o.x], [4, o.x + s], [7.2, o.x], [11, o.x]], features: [gap(1.8, g), gap(4.9, g), gap(8, g)] };
    } },
    { kind: 'sideJump', name: '横から車＋切れ目', min: 120, weight: 1.5, make: o => ({
      length: 10, path: [[10, o.x]], cars: [[3.5, 3.6, o.rnd() * 3.6]], features: [gap(6.8, 1.2)] }) },
    { kind: 'crumbleCross', name: '崩れながら横断', min: 140, weight: 2, make: o => crossing(o, { features: [crumble(1.5, 7.8)] }) },
    { kind: 'crumbleJump', name: '崩れる線＋切れ目', min: 160, weight: 2, make: o => ({
      length: 10, path: [[10, o.x]], features: [crumble(1.3, 4), gap(4, 1.2), crumble(5.2, 8.6)] }) },
    { kind: 'brokenCross', name: 'ちぎれた横断', min: 190, weight: 2, make: o => crossing(o, { features: [gap(3.6, 1.2)] }) },
    { kind: 'blinkCross', name: '点滅する横断', min: 220, weight: 1.5, make: o => crossing(o, { features: [{ ...blink(o, 2.8, 5.6), on: o.cfg.blink.onCross }] }) },
  ];
})();
