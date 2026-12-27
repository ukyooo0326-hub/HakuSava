(() => {
  const $ = id => document.getElementById(id);
  const cfg = HK.CONFIG;

  // 保存。使えない環境でも遊べるようにする
  const KEY = 'hakusen.v1';
  const save = { endlessBest: 0, unlocked: false, homeStars: 0, homeMargin: 0, muted: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* 保存なしで続行 */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 同上 */ } };

  const game = new HK.Game(cfg, 'home');
  const view = new HK.Renderer($('canvas'), cfg);
  const title = new HK.Title(view, cfg);
  const sound = new HK.Sound(cfg, save.muted);
  const music = new HK.Music(cfg, sound);
  let menu = true;      // タイトル画面を出しているか
  let shown = '', meters = -1, part = '', sub = '', slip = false, used = null;

  const isHome = () => game.mode === 'home';
  const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

  // 音の準備ができてからムービーを始める（鳴らせない環境でも 0.4 秒で始める）
  let starting = false;
  function playMovie(fade) {
    if (starting) return;
    starting = true;
    Promise.race([sound.unlock(), new Promise(ok => setTimeout(ok, 400))]).then(() => { starting = false; title.play(fade); });
  }

  function restart() { game.reset(); view.reset(); meters = -1; }

  function choose(mode) {
    if (mode === 'endless' && !save.unlocked) return;
    game.mode = mode;
    menu = false;
    restart();
  }

  const input = new HK.Input($('stage'), cfg, {
    onPress() {
      if (menu && title.waiting) { playMovie(false); return; }
      sound.unlock();
      if (menu) { title.finish(); return; } // ムービーは画面を押すと飛ばせる
      if (game.canRetry) restart();
      if (game.state === 'ready') game.state = 'play'; // 一瞬のタップでも必ず始まる
    },
    onFlick() { sound.unlock(); game.jump(); },
  });
  for (const type of ['pointerup', 'touchend', 'click']) addEventListener(type, () => sound.unlock());

  // ボタン。押したあとスペースキーで再び押されないように、フォーカスを外す
  const button = (id, fn) => $(id).addEventListener('click', e => { e.currentTarget.blur(); fn(); });
  button('home', () => choose('home'));
  button('endless', () => choose('endless'));
  button('toMenu', () => { menu = true; title.finish(); game.mode = 'home'; restart(); });
  button('gate', () => playMovie(false));
  button('movie', () => playMovie(true));
  button('share', () => {});
  button('mute', () => { save.muted = !save.muted; store(); icon(); sound.setMuted(save.muted); });

  function icon() {
    const wave = save.muted ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M16 9q3 3 0 6M19 6q5 6 0 12"/>';
    $('mute').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/>${wave}</svg>`;
    $('gate').querySelector('span').textContent = save.muted ? '音は消してあります' : '音が出ます';
    $('mute').setAttribute('aria-label', save.muted ? '音を出す' : '音を消す');
  }
  icon();

  function popup(text, hint = '') {
    const el = $('combo');
    el.textContent = text;
    if (hint) el.append(Object.assign(document.createElement('small'), { textContent: hint }));
    el.classList.remove('show', 'long'); void el.offsetWidth;
    el.classList.add('show'); el.classList.toggle('long', !!hint);
  }

  function shareUrl(text) {
    const s = cfg.share, q = new URLSearchParams({ text, hashtags: s.tag });
    // 公開中のページで直接開いているときだけ、そのURLを付ける
    const here = location.protocol === 'https:' && window.top === window ? location.origin + location.pathname : '';
    if (s.url || here) q.set('url', s.url || here);
    return 'https://x.com/intent/post?' + q;
  }

  const REASON = { lava: '白線から落ちた！', car: '車にひかれかけた！', dark: '門限アウト' };

  // 結果画面の中身を作り、記録を保存する
  function finish() {
    const h = cfg.home, stars = game.stars;
    let record = '', unlocked = false;
    $('result').classList.toggle('clear', game.cleared);
    if (game.cleared) {
      unlocked = !save.unlocked;
      const best = stars > save.homeStars || (stars === save.homeStars && game.margin > save.homeMargin);
      if (best) { save.homeStars = stars; save.homeMargin = game.margin; }
      save.unlocked = true; store();
      $('reason').textContent = 'ただいま！';
      $('lead').textContent = '門限まで';
      $('score').textContent = `あと${game.margin}`;
      $('unit').textContent = '秒';
      const ok = b => (b ? '達成' : 'あと少し');
      record = `余裕${h.starMargin}秒以上：${ok(game.margin >= h.starMargin)}\n最大コンボ${h.starCombo}以上：${game.maxCombo}コンボ`;
      $('share').href = shareUrl(cfg.share.homeText.replace('{stars}', starText(stars)).replace('{s}', game.margin));
    } else {
      $('reason').textContent = REASON[game.reason];
      const m = game.distance;
      $('unit').textContent = isHome() ? 'で家だった' : '歩いた';
      if (isHome()) {
        $('lead').textContent = 'おしい！';
        $('score').textContent = `あと${game.remain}m`;
        record = `最大コンボ ${game.maxCombo}`;
      } else {
        const best = m > save.endlessBest;
        if (best) { save.endlessBest = m; store(); }
        $('lead').textContent = '帰り道で迷子になって';
        $('score').textContent = m + 'm';
        record = (best ? '自己ベスト更新！' : `自己ベスト ${save.endlessBest}m`) + `　最大コンボ ${game.maxCombo}`;
        $('share').href = shareUrl(cfg.share.text.replace('{m}', m));
      }
    }
    $('record').textContent = record;
    $('share').style.display = isHome() && !game.cleared ? 'none' : '';
    $('unlock').style.display = unlocked ? 'block' : 'none';
    [...$('stars').children].forEach((el, i) => el.classList.toggle('on', i < stars));
  }

  function onEvent(e) {
    sound.play(e);
    if (['honk', 'fade', 'safe', 'zone', 'near'].includes(e.type)) music.duck(e.type === 'honk' ? 0.5 : 0.25);
    view.onEvent(e, game);
    if (e.type === 'near') popup(e.combo > 1 ? `ギリギリ！ ${e.combo}コンボ` : 'ギリギリ！');
    if (e.type === 'safe') popup('3歩までセーフ！');
    if (e.type === 'saved') popup('セーフ！');
    if (e.type === 'zone') popup(e.zone.name, e.zone.hint);
    if (e.type === 'bigJump') popup('大ジャンプ！');
    if (e.type === 'home') popup('ただいま！', '白線だけで帰ってこられた');
    if (e.type === 'fail' || e.type === 'home') finish();
  }

  function updateHud() {
    const now = menu ? (title.done ? 'menu' : title.waiting ? 'gate' : 'movie') : game.state;
    if (now !== shown) {
      shown = now;
      for (const id of ['menu', 'gate', 'skip', 'ready', 'result']) $(id).classList.toggle('show', shown === (id === 'skip' ? 'movie' : id));
      $('hud').style.visibility = shown === 'play' || shown === 'fail' ? 'visible' : 'hidden';
      $('before').textContent = isHome() ? '家まで ' : '';
      if (shown === 'menu') {
        $('homeInfo').textContent = save.homeStars ? `${starText(save.homeStars)}　門限まであと${save.homeMargin}秒` : '400m先の家をめざす';
        $('endless').classList.toggle('locked', !save.unlocked);
        $('endless').setAttribute('aria-disabled', !save.unlocked);
        $('endlessInfo').textContent = !save.unlocked ? '家まで帰ると遊べる' : save.endlessBest ? `自己ベスト ${save.endlessBest}m` : 'どこまで歩ける？';
      }
      if (shown === 'result' && game.cleared)
        for (let i = 0; i < game.stars; i++) setTimeout(() => sound.play({ type: 'star', i }), 150 + i * 250);
    }
    const m = isHome() ? game.remain : game.distance;
    if (m !== meters) $('meters').textContent = meters = m;
    const line = isHome() ? `門限まで ${Math.floor(game.margin / 60)}:${String(game.margin % 60).padStart(2, '0')}` : save.endlessBest ? `ベスト ${save.endlessBest}m` : '';
    if (line !== sub) $('sub').textContent = sub = line;
    const name = game.state === 'play' ? game.course.partAt(game.p.y).name : '';
    if (name !== part) $('part').textContent = part = name;
    if (game.safe.used !== used) $('safe').classList.toggle('used', used = game.safe.used);
    // 落ちそうになったら短く鳴らす
    const near = game.state === 'play' && !game.p.air && game.danger > 0.6;
    if (near && !slip) sound.play({ type: 'slip' });
    slip = near || (slip && game.danger > 0.4);
  }

  addEventListener('resize', () => view.resize());

  let last = 0;
  document.addEventListener('visibilitychange', () => { input.clear(); last = 0; });
  function frame(now) {
    // 画面を離れていた時間は進めない（最大0.1秒まで）
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    const steer = input.takeSteer(dt, cfg.view.widthM / $('stage').clientWidth);
    game.update(dt, input.hold && !menu, steer);
    for (const e of game.events) onEvent(e);
    game.events.length = 0;
    updateHud();
    music.update(!menu && game.state === 'play' ? game.course.mode.zones[game.zone].bgm : null);
    if (menu) {
      title.draw(dt);
      for (const e of title.events) sound.play(e);
      title.events.length = 0;
    } else view.draw(game, dt, input.hold);
    requestAnimationFrame(frame);
  }
  HK.game = game;
  requestAnimationFrame(frame);
})();
