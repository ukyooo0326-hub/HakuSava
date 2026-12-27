// 調整値はすべてここ。長さの単位は m、時間は秒、速さは m/秒。
var HK = {};
HK.CONFIG = {
  view: {
    widthM: 8,          // 画面の横幅に何m分を映すか（小さいほどズーム）
    maxAspect: 0.62,    // PCなど横長画面での 幅÷高さ の上限
    playerFromTop: 0.68, // 主人公の縦位置（0=上端, 1=下端）
    cameraLag: 0.10,    // カメラが追いつくまでの時間
    maxDpr: 2,
  },

  player: {
    walkSpeed: 3.2,
    startTime: 0.10,    // 押してから最高速までの時間
    stopTime: 0.05,     // 離してから止まるまでの時間
    gain: 1.0,          // 指の横移動に対する主人公の移動量（1 = 指と同じだけ動く）
    chaseTime: 0.045,   // 指に追いつくまでの時間（小さいほど機敏）
    chaseSpeed: 7,      // 横移動の最高速
    assist: 0.35,       // 線の中心へ寄せる補助の速さ（0 = なし、大きいほど簡単）
    keySpeed: 3.6,      // PCの←→で動く速さ
    radius: 0.24,       // 車との当たり判定
    stepLength: 0.55,   // 足音の間隔
  },

  jump: {
    speed: 3.6,         // 空中で前へ進む速さ（飛距離 = speed × time）
    time: 0.55,
    height: 0.95,       // 見た目の高さ
    cooldown: 0.10,     // 着地してから次に跳べるまで
    buffer: 0.15,       // 着地直前の入力を覚えておく時間
    coyote: 0.11,       // 線を外れてから落ちるまでの猶予（この間は跳べる）
  },

  flick: {
    distance: 26,       // この距離(px)を
    window: 0.12,       // この時間内に上へ動かすとジャンプ
    rearm: 0.06,        // 指の上への動きがこの時間止まれば次のフリックを受け付ける
  },

  line: {
    halfWidth: 0.46,
    footMargin: 0.10,   // 見た目より少しだけ甘くする幅
  },

  // 車道。x は画面中央を 0 とした横位置。車は左側通行（左車線は奥へ、右車線は手前へ走る）
  lanes: {
    a: { x: -1.5, dir: 1, speed: 8, spawnTime: 3 },    // 後ろから来る車線（spawnTime = 何秒前に現れるか）
    b: { x: 0.9, dir: -1, speed: 6.5, spawnTime: 4.6 },  // 前から来る車線
    width: 2.3,
    periodA: 4.8,       // 車の間隔(秒)。a と b をずらすと、両方空くときが必ず来る
    periodB: 5.4,
    jitter: 0.2,        // 間隔のばらつき
    warnTime: 1.8,      // 追いつかれる何秒前にクラクションを鳴らすか
    signTime: 4.0,      // 何秒前に画面端へ警告マークを出すか
    nearMiss: 0.5,      // 車体との横の隙間がこれ以内なら「ギリギリ」
  },

  // 車が来ない、線の上の安全な立ち位置。道の部品は必ずここで始まり、ここで終わる
  ports: { R: 2.6, C: -0.3, L: -2.95 },

  // 点滅する線
  blink: { period: 3.3, on: 2.2, onCross: 2.7, fade: 0.6 },
  // 崩れる線：踏んでから delay 秒で落ちる。cell は1かけらの長さ
  crumble: { delay: 0.5, cell: 0.3 },

  // 「3歩までセーフ！」（1プレイ1回）
  safe: { steps: 3, stepLength: 0.62, pull: 2.2, slowTime: 0.45 },

  car: {
    speed: 11,
    length: 2.5,
    width: 1.35,
    roadHalf: 1.15,     // 横道の幅の半分
    warnTime: 1.3,      // 主人公の前を通る何秒前に予告するか
    shadowLength: 5,    // 車の前に伸びる影の長さ
    honkRange: 11,      // この距離まで近づいた横道だけ音を鳴らす
    nearMiss: 0.6,      // 当たり判定からこの距離以内なら「ギリギリ」
    comboTime: 9,       // 次のギリギリまでこの秒数が空くとコンボが切れる
    slowTime: 0.12,     // ギリギリ時のスロー演出（実時間）
    slowRate: 0.35,
  },

  dark: {
    start: -9,
    speed: 1.35,
    speedPerM: 0.0013,  // 進んだ距離1mごとの加速
    maxSpeed: 2.0,
    maxLag: 12,         // これ以上は引き離せない
    warnRange: 5,
  },

  fail: {
    fadeTime: 0.22,     // 溶岩が消えるまで
    standTime: 1.0,     // 立ち尽くす時間
    retryLock: 0.35,    // 誤タップ防止。これ以降は演出中でもリトライできる
  },

  // 表紙ムービーの時刻（秒）
  title: {
    out: 1.2,           // 玄関から出てくる
    melt: 4.4,          // 道がひび割れ始める
    notice: 6.4,        // 主人公が気づく（ここで道がマグマになりきる）
    brave: 7.7,         // 覚悟を決めた顔になる
    end: 8.2,           // タイトルが出る
  },

  audio: {
    volume: 0.5,        // 全体の音量
    bgm: 0.8,           // BGMの音量（0 = なし）
  },

  // エンドレス。難しさは rampM メートルかけて 0 から 1 へ上がり、各値は下の「最大時の倍率」に近づく
  endless: {
    rampM: 500,
    lineWidth: 0.68,    // 線の太さ
    laneSpeed: 1.3,     // 前後の車の速さ
    lanePeriod: 0.88,   // 前後の車の間隔
    sideSpeed: 1.25,    // 横からの車の速さ
    sidePeriod: 0.82,   // 横からの車の間隔
    trafficFrom: 20,    // 車道に車が出始める距離
    zones: [            // 100mごとの背景（theme は render.js の見た目の番号、bgm は music.js の曲名）
      { name: '住宅街', bgm: 'walk', theme: 0 }, { name: '商店街', bgm: 'shop', theme: 1 }, { name: '海の上', bgm: 'sea', theme: 2 }, { name: '宇宙', bgm: 'space', theme: 3 },
    ],
  },
  zoneM: 100,           // 背景が変わる間隔

  // 家まで帰る。仕掛けの順番は固定で、曲がり方、左右、車や点滅のタイミングは毎回変わる
  // kinds は js/parts.js の部品名。1フェーズ 100m に収まる数にする（余りは普通の線になる）
  // 「横断」系の合計は奇数にする（最後に道の中央＝玄関の正面へ着くため）
  home: {
    goal: 400,
    rampM: 850,         // 難しさが最大になる距離。大きいほどやさしい
    zones: [
      { name: '通学路', bgm: 'walk', hint: '線は車道にもはみ出す', theme: 0, kinds: ['curve', 'jump', 'cross', 'curve', 'side', 'cross', 'curve', 'side'] },
      { name: '商店街', bgm: 'shop', hint: '点滅する線は、ついた直後に渡ろう', theme: 1, kinds: ['blink', 'curve', 'blink', 'side', 'cross', 'blink', 'curve', 'blinkCross', 'jump'] },
      { name: '橋の上', bgm: 'sea', hint: '崩れる線では止まらない', theme: 2, kinds: ['crumble', 'side', 'crumble', 'curve', 'crumbleCross', 'crumble', 'blink', 'crumbleJump', 'crumbleCross'] },
      { name: '家の近く', bgm: 'home', hint: 'ちぎれた線はジャンプで', theme: 0, kinds: ['broken', 'curve', 'brokenCross', 'crumbleJump', 'sideJump', 'blink', 'broken', 'crumbleJump', 'jump'] },
    ],
    stopB: 60, stopA: 25, // 家の何m手前から、前から／後ろからの車を止めるか
    launch: 3,          // 線の終わりの何m手前から大ジャンプになるか
    yard: 5.5,          // 線の終わりから玄関まで
    jumpTime: 1.25,
    jumpHeight: 2.6,
    clearTime: 2.2,     // 「ただいま！」の演出の長さ
    curfew: 250,        // 門限（秒）。これより何秒早く帰れたかが「余裕」
    starMargin: 100,    // 余裕がこの秒数以上で星ひとつ
    starCombo: 6,       // 最大コンボがこの数以上で星ひとつ
  },

  share: {
    text: '帰り道で迷子になって{m}m歩いた',
    homeText: '白線だけを歩いて家に帰れた {stars} 門限まであと{s}秒',
    tag: '白線サバイバル',
    url: '',            // 投稿に付けるURL。空なら、公開中のページのURLを自動で使う
  },
};
