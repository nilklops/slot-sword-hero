/* スロット剣の勇者 試作: ルールだけ（描画なし）。ブラウザと node の両方で動く。 */
(function (root) {
  'use strict';
  /* 表示する言葉は T() を通す。ブラウザでは i18n.js が先に読み込まれて言語に合わせる。node ではそのまま */
  var T = (typeof window !== 'undefined' && window.T) || function (s) { return s; };

  var REELS = 3, FACES = 6;

  var SYM = {
    sword:  { name: T('剣'),   price: 8,  base: 6 },
    axe:    { name: T('斧'),   price: 14, base: 11 },
    fire:   { name: T('炎'),   price: 10, base: 4 },
    shield: { name: T('盾'),   price: 7,  base: 5 },
    potion: { name: T('薬'),   price: 7,  base: 5 },
    coin:   { name: T('金貨'), price: 6,  base: 3 },
    blank:  { name: T('空き'), price: 0,  base: 1 },
    curse:  { name: T('呪い'), price: 0,  base: 3 },
    seven:  { name: '7',    price: 0,  base: 1 }
  };
  var LV_PRICE = [1, 2.4, 4.5];
  var SHOP_WEIGHT = [['sword', 4], ['shield', 3], ['potion', 3], ['fire', 3], ['coin', 2], ['axe', 2]];

  var ROLE_NAME = {
    sword:  [T('斬る'), T('二段斬り'), T('勇者の一閃')],
    axe:    [T('たたき割る'), T('兜割り'), T('断頭')],
    fire:   [T('火の粉'), T('延焼'), T('業火')],
    shield: [T('守る'), T('構え'), T('鉄壁')],
    potion: [T('ひとくち'), T('がぶ飲み'), T('女神の雫')],
    coin:   [T('小銭'), T('小当たり'), T('ジャックポット')],
    blank:  [T('素手'), T('じたばた'), T('やけくそ')],
    curse:  [T('呪い'), T('呪いの重ね'), T('大凶')],
    seven:  [T('ラッキー7'), T('7が2つ'), T('大当たり')]
  };

  var MOBS = [
    { id: 'slime',  name: T('スライム'),     hp: 1.0, atk: 0.7, ct: 3, trait: 'grow', weak: 'fire' },
    { id: 'bat',    name: T('吸血コウモリ'), hp: 0.7, atk: 1.0, ct: 2, trait: 'leech', weak: 'sword' },
    { id: 'skull',  name: T('ガイコツ呪術師'), hp: 1.1, atk: 1.1, ct: 3, trait: 'curse', weak: 'axe' },
    { id: 'goblin', name: T('盾持ちゴブリン'), hp: 0.9, atk: 1.3, ct: 3, trait: 'armor', armor: 2, weak: 'fire' },
    { id: 'ghost',  name: T('封じの亡霊'),   hp: 1.3, atk: 1.5, ct: 3, trait: 'jam', weak: 'sword' }
  ];
  var ITEMS = {
    nudge:  { name: T('ずらしの楔'), desc: T('リール1本を上か下に1つずらす'), price: 5 },
    respin: { name: T('砂時計'),     desc: T('リール1本だけ回し直す'),       price: 6 },
    hold:   { name: T('留め金'),     desc: T('リール1本を残して、ほかの2本を回し直す'), price: 8 },
    double: { name: T('倍掛けの杯'), desc: T('このターンの効果が2倍'),       price: 9 }
  };
  var EVENTS = {
    shop:   { name: T('闇市'),     desc: T('金貨で絵柄と道具を買う') },
    spring: { name: T('泉'),       desc: T('最大HP +4、HPを50%回復する') },
    smith:  { name: T('鍛冶屋'),   desc: T('絵柄を1つ鍛えてLvを上げる') },
    gamble: { name: T('博打小屋'), desc: T('金貨の半分を賭ける。勝てば3倍') },
    chest:  { name: T('宝箱'),     desc: T('道具か金貨が入っている') },
    shrine: { name: T('血の祠'),   desc: T('HPを8捧げて遺物を1つ得る') },
    elite:  { name: T('強敵'),     desc: T('次の敵が手強くなる。倒せば遺物を1つ選べ、金貨も2倍') },
    mystery:{ name: T('？'),       desc: T('行ってみるまで何があるか分からない') }
  };
  /* 地図: 地ごとに3本の道。この数の敵を倒すたびに、次に寄る場所を1つ選ぶ。9体目のあとは必ず闇市、その先に主 */
  var MAP_AFTER = [1, 3, 5, 7, 8];
  var TUNE_REMOVES = 1;
  var BAG_MAX = 8;                                           /* 控え袋: 外した絵柄を溜めておく。呪いは入らない */                                      /* 整備: 並べ替えは何度でも、外せるのは1つ */
  var SPRING_HEAL = 0.5, SPRING_MAX = 4;
  var MAP_POOL = { shop: 1, spring: 1, smith: 1, gamble: 0.6, chest: 1, shrine: 0.6, elite: 1, mystery: 0.8 };
  var MAP_ELITE_COLS = 2;                                   /* 強敵が出る列は1つの地で2列まで */
  function makeMap(rnd) {
    var elites = 0;
    var cols = MAP_AFTER.map(function (after, c) {
      var pool = Object.keys(MAP_POOL).filter(function (k) { return !(k === 'elite' && (c === 0 || elites >= MAP_ELITE_COLS)); }), out = [];
      for (var lane = 0; lane < 3; lane++) {
        var tot = 0; pool.forEach(function (k) { tot += MAP_POOL[k]; });
        var r = rnd() * tot, pick = pool[pool.length - 1];
        for (var j = 0; j < pool.length; j++) { r -= MAP_POOL[pool[j]]; if (r < 0) { pick = pool[j]; break; } }
        pool.splice(pool.indexOf(pick), 1); out.push(pick);
      }
      if (out.indexOf('elite') >= 0) elites++;
      return out;
    });
    return { cols: cols, col: -1, lane: 1, got: {}, path: [] };
  }
  function mapReach(st) { var l = st.map.lane; return [l - 1, l, l + 1].filter(function (x) { return x >= 0 && x <= 2; }); }
  /* 旅は3つの地で終わる。最後の地のボス（魔王）を倒せばクリア */
  var AREAS = [
    { name: T('荒れ地の街道'), boss: { id: 'knight', name: T('黒騎士'), hp: 1.9, atk: 1.0, ct: 3, trait: 'charge', armor: 2, weak: 'axe' } },
    { name: T('呪いの森'),     boss: { id: 'lich', name: T('屍の王'), hp: 3.5, atk: 1.0, ct: 3, trait: 'curse', armor: 0, weak: 'fire' } },
    { name: T('魔王城'),       boss: { id: 'demon', name: T('魔王'), hp: 8.0, atk: 1.1, ct: 3, trait: 'charge', armor: 3, weak: 'sword' } }
  ];
  var TRAITS = {
    curse: T('空き面に呪いを混ぜる'),
    armor: T('鎧（炎は通る）'),
    jam:   T('リールを封じる'),
    grow:  T('殴るたび強くなる'),
    leech: T('吸血（盾で防げる）'),
    charge: T('鎧・2回に1回は大技')
  };
  /* 後半の地で敵に付く2つ目の型。森で「逆上」を覚え、城ではそれに「盾砕き」が加わる */
  var TRAITS2 = {
    enrage: T('逆上（HP半分で加速）'),
    pierce: T('盾砕き（盾は半分）')
  };
  var AREA_ATK = [1, 1.0, 1.05];                                  /* 地ごとの敵の攻撃倍率。身構えを覚えた前提で後半を重くする */
  /* 賭け金: 回す前に決める。金貨を払って、そのターンの効果を上げる（金貨の絵柄の払い出しは増えない） */
  var BETS = [{ name: T('賭けない'), mult: 1, cost: 0, pct: 0 }, { name: T('上乗せ'), mult: 1.5, cost: 3, pct: 0.12 }, { name: T('大勝負'), mult: 2, cost: 7, pct: 0.3 }];
  /* 持ち金が多いほど高くつく（余った金貨で毎回賭けるのを防ぐ） */
  function betCost(st, lv) { if (!lv) return 0; return Math.max(1, Math.ceil(Math.max(BETS[lv].cost * st.area, st.coins * BETS[lv].pct) * (1 - 0.25 * pk(st, 'discount')))); }
  function setBet(st, lv) { if (!BETS[lv] || st.coins < betCost(st, lv)) return false; st.bet = lv; return true; }
  /* 相乗効果: 中央の段で隣り合った2つの絵柄 */
  var SYNERGY = {
    flame:   { name: T('炎の刃'),     desc: T('炎＋剣/斧: 鎧を無視して燃やす') },
    counter: { name: T('反撃の構え'), desc: T('盾＋剣/斧: 盾の分だけ追加ダメージ') },
    holy:    { name: T('聖なる守り'), desc: T('薬＋盾: 回復量と同じだけ盾を得る') },
    bounty:  { name: T('賞金首'),     desc: T('金貨＋剣/斧: 殴って金貨を倍もらう') },
    liquor:  { name: T('火酒'),       desc: T('薬＋炎: 火傷が2倍') }
  };
  var SYN_PAIR = { 'fire+sword': 'flame', 'axe+fire': 'flame', 'shield+sword': 'counter', 'axe+shield': 'counter', 'potion+shield': 'holy', 'coin+sword': 'bounty', 'axe+coin': 'bounty', 'fire+potion': 'liquor' };
  var SYN_TARGET = { flame: ['sword', 'axe'], counter: ['sword', 'axe'], holy: ['potion'], bounty: ['sword', 'axe'], liquor: ['fire'] };
  /* 遺物: 持っているだけで効く */
  var RELICS = {
    blankcoin: { name: T('穴あき財布'), desc: T('中央に空きが出るたび金貨+2') },
    thorns:    { name: T('棘の盾飾り'), desc: T('盾で防いだ分のダメージを敵に返す') },
    leech:     { name: T('吸血の牙'),   desc: T('敵を倒すたびHP+2') },
    whet:      { name: T('研ぎ石'),     desc: T('剣と斧のダメージ+3') },
    flint:     { name: T('消えない火種'), desc: T('敵の火傷が減らなくなる') },
    ring:      { name: T('博徒の指輪'), desc: T('2つ揃いの効果が1.5倍') },
    bag:       { name: T('底なしの袋'), desc: T('敵を5体倒すごとに道具を1つ得る') },
    goldtooth: { name: T('金の歯'),     desc: T('倒したときの金貨が1.5倍') },
    mirror:    { name: T('合わせ鏡'),   desc: T('中央以外のラインの威力が4割から8割に上がる') },
    anvil:     { name: T('重い金床'),   desc: T('3つ揃いの効果が1.5倍') },
    sandstop:  { name: T('止まった砂'), desc: T('現れた敵の最初の攻撃が1回遅れる') },
    spark:     { name: T('火打ち金'),   desc: T('現れた敵に火傷3を与える') },
    bell:      { name: T('祓いの鈴'),   desc: T('呪いが出てもダメージを受けず、金貨+3になる') },
    bulwark:   { name: T('城壁のかけら'), desc: T('攻撃を受けても、余った盾の半分が残る') }
  };
  var RELIC_PRICE = 18;
  /* スロット台のレベルアップで選ぶ強化。同じものを重ねて取れる（max まで） */
  var PERKS = {
    blade:    { name: T('刃を研ぐ'),     desc: T('剣と斧のダメージ +2'), max: 5, dir: T('攻め') },
    ember:    { name: T('火力を上げる'), desc: T('炎のダメージ +2、火傷 +1'), max: 4, dir: T('攻め') },
    crit:     { name: T('会心の歯車'),   desc: T('攻撃が12%の確率で2倍になる'), max: 4, dir: T('攻め') },
    weak:     { name: T('急所の目'),     desc: T('弱点へのダメージ倍率 +0.5'), max: 3, dir: T('攻め') },
    guard:    { name: T('装甲を厚く'),   desc: T('盾 +2。盾の絵柄が、得た盾の4割ぶん敵も殴る'), max: 5, dir: T('守り') },
    brew:     { name: T('薬を濃く'),     desc: T('薬の回復 +2。薬の絵柄が、回復量の半分ぶん敵にも効く'), max: 5, dir: T('守り') },
    heart:    { name: T('心臓を大きく'), desc: T('最大HP +8（その分回復する）'), max: 9, dir: T('守り') },
    start:    { name: T('用心深い目'),   desc: T('敵が現れるたび盾 +3'), max: 4, dir: T('守り') },
    purse:    { name: T('腹に金を貯める'), desc: T('金貨の絵柄 +2、倒した金貨 +15%。金貨の絵柄が、出た金貨と同じだけ敵も殴る'), max: 4, dir: T('金') },
    discount: { name: T('賭け上手'),     desc: T('賭け金が25%安くなり、賭けたときの倍率 +0.2'), max: 3, dir: T('金') },
    combo:    { name: T('揃いの妙'),     desc: T('2つ揃いの効果 +30%'), max: 3, dir: T('役') },
    bond:     { name: T('相性の妙'),     desc: T('相乗効果が強くなる（反撃・賞金首 +50%、炎の刃の火傷 +1）'), max: 3, dir: T('役') }
  };
  function pk(st, id) { return (st.perks && st.perks[id]) || 0; }
  function xpNeed(lv) { return Math.round(8 + 5 * (lv - 1) + 0.3 * (lv - 1) * (lv - 1)); }
  /* 成長盤: 中央から始め、解放済みのマスに隣り合うマスを1レベルにつき1つ解放していく。
     上=攻め、下=守り、左=金、右=役。ラインのマスは取った数だけ当たりラインが増える（上の段→下の段→斜め） */
  var GUARD_HIT = 0.4, BREW_HIT = 0.5, PURSE_HIT = 1.0, BET_UP = 0.2;      /* 守りと金のマスが火力にもなる割合（1段あたり） */
  var JACKPOT_COINS = 77;
  var STREAK_MAX = 10, STREAK_DMG = 0.03, STREAK_COIN = 0.05;   /* 勢い1つにつき 攻撃+3%、倒した金貨+5%。HPを削られると0に戻る */
  var NODE_STACK = 2;                                           /* 1マスで強化が何段ぶん上がるか */
  var BOARD = [
    [-2,-2,'line',T('ライン')], [-1,-2,'ember',T('火')], [0,-2,'blade',T('刃')],  [1,-2,'weak',T('急所')], [2,-2,'line',T('ライン')],
    [-2,-1,'purse',T('金')],    [-1,-1,'ember',T('火')], [0,-1,'blade',T('刃')],  [1,-1,'crit',T('会心')], [2,-1,'bond',T('相性')],
    [-2, 0,'discount',T('賭け')], [-1,0,'purse',T('金')], [0,0,'start0',T('台')], [1,0,'combo',T('揃い')], [2,0,'combo',T('揃い')],
    [-2, 1,'discount',T('賭け')], [-1,1,'heart','HP'], [0,1,'guard',T('盾')],  [1,1,'brew',T('薬')],   [2,1,'bond',T('相性')],
    [-2, 2,'line',T('ライン')], [-1,2,'heart','HP'], [0,2,'guard',T('盾')],    [1,2,'start',T('用心')], [2,2,'line',T('ライン')]
  ].map(function (n) { return { key: n[0] + ',' + n[1], x: n[0], y: n[1], perk: n[2], short: n[3] }; });
  var LINE_NODE = { name: T('当たりライン増設'), desc: T('当たりラインが1本増える（斜め＼ → 斜め／）。2本増えたあとは、追加ラインの払いが上がる'), dir: T('ライン') };
  function nodeInfo(n) { return n.perk === 'line' ? LINE_NODE : n.perk === 'start0' ? { name: T('スロット台'), desc: T('ここから広げていく'), dir: '' } : PERKS[n.perk]; }
  function boardOpen(st) {
    return BOARD.filter(function (n) {
      if (st.board[n.key]) return false;
      return BOARD.some(function (m) { return st.board[m.key] && Math.abs(m.x - n.x) + Math.abs(m.y - n.y) === 1; });
    }).map(function (n) { return n.key; });
  }
  function has(st, id) { return st.relics.indexOf(id) >= 0; }
  function freeRelics(st) { return Object.keys(RELICS).filter(function (id) { return !has(st, id) && (st.locked || []).indexOf(id) < 0; }); }
  function pickSome(arr, n, rnd) {
    var a = arr.slice(), out = [];
    while (a.length && out.length < n) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
    return out;
  }
  function randomItem(st, rnd) {
    var q = rnd(), k = q < 0.4 ? 'nudge' : q < 0.7 ? 'respin' : q < 0.85 ? 'hold' : 'double';
    st.items[k] = Math.min(9, st.items[k] + 1);
    return k;
  }

  function kindOf(f) { return f ? f.k : 'blank'; }
  function lvOf(f) { return f ? f.lv : 1; }
  function F(k, lv) { return { k: k, lv: lv || 1 }; }

  /* 敵の伸び。攻撃は「1発で即死」にならない傾きに抑え、代わりに体力を伸ばして長く殴り合わせる */
  var HP2 = 0.48, HPK = 1.35, ATK1 = 1.5, ATK2 = 0.05, HP_PER_LV = 2, MAX_RELICS = 4;
  var uid = 0;
  /* 旅の条件: 出発のときに2つから1つ選ぶ。どれも得と損が組になっている */
  var CONDS = {
    armory: { name: T('武器市の旅'), desc: T('闇市に斧が必ず1つ並ぶ。薬は並ばない') },
    rich:   { name: T('成金の旅'),   desc: T('倒した金貨 +50%。闇市の値段 +30%') },
    cursed: { name: T('呪われた旅'), desc: T('リール2本に呪いが1つずつ入っている。最大HP +12、楔と留め金を2つずつ持って出る') },
    hunter: { name: T('狩人の旅'),   desc: T('弱点への倍率 +1。弱点以外の剣・斧・炎は -20%') },
    lucky:  { name: T('賭博師の旅'), desc: T('各リールの7が2つになる。倒した金貨 -20%') }
  };
  /* 掟: 魔王を倒すたびに1つ上の段が選べるようになる。選んだ段までの掟がすべて掛かる */
  var LAWS = [
    T('敵の体力 +8%'),
    T('闇市の値段 +15%'),
    T('薬の回復 -20%'),
    T('敵の攻撃 +8%'),
    T('最大HP -5')
  ];
  function law(st, n) { return !!st && (st.law || 0) >= n; }
  function priceMul(st) { return (st.cond === 'rich' ? 1.3 : 1) * (law(st, 2) ? 1.15 : 1); }
  function applyCond(st, id) {
    if (!CONDS[id]) return false;
    st.cond = id;
    if (id === 'cursed') { st.reels[0][4] = F('curse', 1); st.reels[2][4] = F('curse', 1); st.maxHp += 12; st.hp += 12; st.items.nudge += 2; st.items.hold += 2; }
    if (id === 'lucky') { st.reels.forEach(function (r) { r[5] = F('seven', 1); }); }
    return true;
  }
  function chooseOmen(st, i) {
    var e = st.event;
    if (!e || e.type !== 'omen' || !e.options[i]) return null;
    applyCond(st, e.options[i]); st.event = null;
    return st.cond;
  }
  /* 魔王の一族。掟の段が上がるほど、最後の主が魔王の身内に代わる。倒すと博打仲間になる */
  var CLAN = [
    { id: 'demon',  name: T('魔王'),       weak: 'sword', hi: '' },
    { id: 'demon1', name: T('魔王の弟'),   weak: 'axe',   hi: T('兄貴がハマってるって聞いてさ。オレにも回させろよ。') },
    { id: 'demon2', name: T('魔王の妹'),   weak: 'fire',  hi: T('お兄ちゃんたちばっかりずるい！ わたしも回す！') },
    { id: 'demon3', name: T('魔王のおじ'), weak: 'sword', hi: T('へっへっへ……ここが噂の博打小屋か。ワシの庭みたいなもんよ。') },
    { id: 'demon4', name: T('魔王の嫁'),   weak: 'axe',   hi: T('……あなた。こんな所で、なにをしているのかしら。') },
    { id: 'demon5', name: T('大魔王'),     weak: 'fire',  hi: T('孫どもが帰ってこんと思えば……。どれ、わしにも一つ。') }
  ];
  function clanBoss(st) { return CLAN[Math.min(CLAN.length - 1, (st && st.law) || 0)]; }
  function makeEnemy(area, stage, rnd, st) {
    var idx = (area - 1) * 10 + stage;
    var boss = stage === 10;
    var m;
    if (boss) { m = AREAS[Math.min(area, AREAS.length) - 1].boss; if (area >= AREAS.length) { var cb = clanBoss(st); m = Object.assign({}, m, { id: cb.id, name: cb.name, weak: cb.weak }); } }
    else if (idx === 1) m = MOBS[0];
    else {
      var unlocked = Math.min(MOBS.length, 1 + Math.ceil(stage / 2) + (area > 1 ? 2 : 0));
      m = MOBS[Math.floor(rnd() * unlocked)];
    }
    var hp = Math.max(4, Math.round((8 + 3.8 * idx + HP2 * idx * idx) * m.hp * (1 + HPK * (area - 1) * (area - 1) / 4) * (law(st, 1) ? 1.08 : 1)));
    var atk = Math.max(1, Math.round((5 + ATK1 * idx + ATK2 * idx * idx) * m.atk * AREA_ATK[Math.min(area, AREA_ATK.length) - 1] * (law(st, 4) ? 1.08 : 1)));
    var t2 = [];
    if (area >= 2 && (!boss || area >= 3) && m.ct > 2) t2.push('enrage');     /* 森の雑魚と、魔王 */
    if (area >= 3 && !boss) t2.push('pierce');                    /* 城の雑魚 */
    return {
      t2: t2, raged: false, name0: m.name,
      uid: ++uid, id: m.id, name: (boss ? '' : area === 2 ? T('飢えた') : area >= 3 ? T('城の') : '') + m.name, boss: boss,
      hp: hp, maxHp: hp, atk: atk, ct: m.ct, ctMax: m.ct, burn: 0,
      reward: (4 + idx) * (boss ? 4 : 1), fresh: false,
      trait: m.trait || null, armor: m.armor || 0, weak: m.weak || null, attacks: 0, grow: Math.max(1, Math.round(atk * 0.25))
    };
  }

  /* 旅をまたいで残る解放。これまでに倒した合計数で、最初の台の種類と、出てくる遺物が増える */
  var LOADOUTS = {
    std:   { name: T('剣の台'),     desc: T('剣が多い。素直に殴る'), reels: [['sword','sword','shield'], ['sword','potion','coin'], ['sword','shield','fire']], items: { nudge: 1, respin: 1, hold: 0, double: 0 } },
    fire:  { name: T('火吹きの台'), desc: T('炎が3本にある。火傷で削り、鎧に強い。盾は薄い'), reels: [['fire','fire','sword'], ['fire','sword','potion'], ['fire','shield','sword']], items: { nudge: 1, respin: 0, hold: 1, double: 0 } },
    miser: { name: T('守銭奴の台'), desc: T('金貨と盾が多い。序盤は非力だが、金で育つ。杯を1つ持つ'), reels: [['coin','sword','shield'], ['coin','sword','shield'], ['coin','sword','potion']], items: { nudge: 1, respin: 0, hold: 0, double: 1 } }
  };
  var UNLOCKS = [
    { at: 8, type: 'relic', id: 'spark' }, { at: 18, type: 'loadout', id: 'fire' }, { at: 30, type: 'relic', id: 'bell' },
    { at: 45, type: 'loadout', id: 'miser' }, { at: 62, type: 'relic', id: 'sandstop' }, { at: 82, type: 'relic', id: 'anvil' },
    { at: 105, type: 'relic', id: 'bulwark' }, { at: 130, type: 'relic', id: 'mirror' }
  ];
  function unlockName(u) { return u.type === 'relic' ? T('遺物「{name}」', {name: RELICS[u.id].name}) : T('最初の台「{name}」', {name: LOADOUTS[u.id].name}); }
  function lockedRelics(total) { return UNLOCKS.filter(function (u) { return u.type === 'relic' && total < u.at; }).map(function (u) { return u.id; }); }
  function openLoadouts(total) { return ['std'].concat(UNLOCKS.filter(function (u) { return u.type === 'loadout' && total >= u.at; }).map(function (u) { return u.id; })); }
  /* 倒れた理由と、次に活かせることを返す。死んで覚えるための振り返り */
  var LESSON = {
    grow:   T('殴るたびに攻撃が強くなる敵。長引かせず、早めに倒しきる'),
    leech:  T('与えたダメージの分だけ回復する敵。盾で防ぎきれば回復されない'),
    curse:  T('リールの空き面に呪いを混ぜる敵。空き面を絵柄で埋めておくと混ぜられない。入った呪いは闇市で上書きして消せる'),
    jam:    T('リールを封じる敵。封じられたリールは次のスピンで空き扱いになる'),
    armor:  T('鎧で1発ごとのダメージを減らす敵。炎は鎧を無視する'),
    charge: T('2回に1回、2倍の大技を撃つ。予告が「大技」のターンは、回す前に「身構える」を選ぶか、盾を賭け金や杯で厚くして受ける')
  };
  function deathReport(st) {
    var h = st.lastHit, out = { cause: '', lines: [], killer: '', weak: '' };
    if (!h) return out;
    if (h.curse) {
      out.cause = T('呪いの絵柄で ') + h.dmg + T(' ダメージを受けて倒れた（残りHP ') + h.hpBefore + T('）');
      out.lines.push(T('呪いは中央に出るたび自分に返る。賭けていると重くなる'));
      out.lines.push(T('闇市で呪いの面に別の絵柄を上書きすると消せる'));
      if (st.curseDmg) out.lines.push(T('この旅で呪いから受けた合計 ') + st.curseDmg);
      return out;
    }
    out.killer = h.id; out.weak = h.weak;
    out.cause = T(h.heavy ? '{name} の大技 {power} を、盾 {blocked} で受けて倒れた（残りHP {hp}）' : '{name} の攻撃 {power} を、盾 {blocked} で受けて倒れた（残りHP {hp}）', {name: h.name, power: h.power, blocked: h.blocked, hp: h.hpBefore});
    if (h.trait && LESSON[h.trait]) out.lines.push(LESSON[h.trait]);
    if (h.t2 && h.t2.indexOf('enrage') >= 0) out.lines.push(h.raged ? T('逆上していた。HPが半分を切ると攻撃が1回早まる。半分の手前で止めて、次の一撃でまとめて削りきると逆上の時間が短い') : T('この地の敵はHPが半分を切ると逆上し、攻撃が1回早まる'));
    if (h.t2 && h.t2.indexOf('pierce') >= 0) out.lines.push(T('盾砕きの敵。盾は半分しか効かない。身構えと回復、最大HPで受ける'));
    if (h.blocked === 0) out.lines.push(T('盾が0だった。敵の予告の数字が残りHPを超えていたら、回す前に「身構える」を選ぶと受けるダメージが半分になる'));
    else if (h.dmg >= h.hpBefore && h.blocked < h.power) out.lines.push(T('盾が ') + (h.power - h.blocked - h.hpBefore + 1) + T(' 足りなかった') + (h.braced ? '' : T('。「身構える」を選んでいれば受けるのは ') + Math.max(0, Math.ceil(h.power / 2) - h.blocked) + T(' だった')));
    var worst = null, took = st.took || {};
    Object.keys(took).forEach(function (k) { if (!worst || took[k] > took[worst]) worst = k; });
    if (worst && worst !== h.id && took[worst] > took[h.id]) {
      var wn = worst; MOBS.forEach(function (m) { if (m.id === worst) wn = m.name; }); AREAS.forEach(function (a) { if (a.boss.id === worst) wn = a.boss.name; }); CLAN.forEach(function (c) { if (c.id === worst) wn = c.name; });
      out.lines.push(T('この旅で一番削られた相手は ') + wn + T('（合計 ') + took[worst] + T('）'));
    }
    return out;
  }
  /* 母の差し入れ: やられて帰るたびに1段ずつ増える（最大5）。最初のHP・金貨・道具が増える */
  var GIFT_MAX = 5;
  function giftOf(g) { g = Math.max(0, Math.min(GIFT_MAX, g | 0)); return { hp: 2 * g, coins: 5 * g, respin: g >= 3 ? 1 : 0, nudge: g >= 5 ? 1 : 0 }; }
  function giftDesc(g) { var x = giftOf(g), p = []; if (x.hp) p.push(T('最初のHP +{n}', { n: x.hp })); if (x.coins) p.push(T('金貨 +{n}', { n: x.coins })); if (x.respin) p.push(T('回し直し +1')); if (x.nudge) p.push(T('ずらし +1')); return p.join(T('、')); }
  /* 持ち越し: 前の旅のリールから1つだけ、次の旅のリールの空きに入れる */
  function keepable(st) { var seen = {}, out = []; st.reels.forEach(function (r) { r.forEach(function (f) { if (!f || f.k === 'curse') return; var key = f.k + ':' + (f.lv || 1); if (seen[key]) return; seen[key] = 1; out.push({ k: f.k, lv: f.lv || 1 }); }); }); return out; }
  function newGame(rnd, o) {
    o = o || {};
    var lo = LOADOUTS[o.loadout] || LOADOUTS.std;
    var st = {
      hp: 40, maxHp: 40, block: 0, coins: 0,
      reels: lo.reels.map(function (r) { return r.map(function (k) { return F(k); }).concat([F('seven'), null, null]); }),   /* 各リールに7が1つ */
      area: 1, stage: 1, kills: 0, spins: 0, loadout: LOADOUTS[o.loadout] ? o.loadout : 'std', locked: (o.locked || []).slice(),
      items: { nudge: lo.items.nudge, respin: lo.items.respin, hold: lo.items.hold, double: lo.items.double }, pending: null, bet: 0,
      relics: [], jam: [0, 0, 0], level: 1, xp: 0, perks: {}, levelUps: 0, board: { '0,0': true }, lineNodes: 0,
      event: null, eventQ: [], bag: [null, null, null, null, null, null, null, null], over: false, enemy: null, map: null
    };
    st.map = makeMap(rnd);
    var gf = giftOf(o.gift); st.maxHp += gf.hp; st.hp = st.maxHp; st.coins += gf.coins; st.items.respin += gf.respin; st.items.nudge += gf.nudge;
    if (o.keep && SYM[o.keep.k] && o.keep.k !== 'curse') {
      var best = 0, room = -1; st.reels.forEach(function (r, i) { var n = r.filter(function (f) { return !f; }).length; if (n > room) { room = n; best = i; } });
      var at = st.reels[best].indexOf(null); if (at >= 0) st.reels[best][at] = F(o.keep.k, o.keep.lv);
    }
    st.law = Math.max(0, Math.min(LAWS.length, o.law | 0));
    if (law(st, 5)) { st.maxHp -= 5; st.hp = st.maxHp; }
    if (o.cond) applyCond(st, o.cond);
    else if (o.omen) {
      var ids = Object.keys(CONDS), a = Math.floor(rnd() * ids.length), b = (a + 1 + Math.floor(rnd() * (ids.length - 1))) % ids.length;
      st.event = { type: 'omen', options: [ids[a], ids[b]] };
    }
    st.enemy = makeEnemy(1, 1, rnd, st);
    return st;
  }

  /* 次の攻撃で実際に来るダメージ。大技の回は2倍 */
  function nextAtk(e) { return e.trait === 'charge' && e.attacks % 2 === 1 ? e.atk * 2 : e.atk; }
  /* 身構え: いつでも無料で選べる。そのターン、与えるダメージも受けるダメージも半分 */
  function incoming(st, e) { var p = nextAtk(e); return (st.brace || st.bracing) ? Math.ceil(p / 2) : p; }
  function setBrace(st, on) { if (st.pending || st.over || st.event) return false; st.brace = !!on; return true; }
  function snap(st) {
    var e = st.enemy;
    return {
      hp: st.hp, maxHp: st.maxHp, block: st.block, coins: st.coins,
      area: st.area, stage: st.stage, areaName: AREAS[Math.min(st.area, AREAS.length) - 1].name, areas: AREAS.length, won: !!st.won, kills: st.kills, cond: st.cond || '', condName: st.cond ? CONDS[st.cond].name : '', law: st.law || 0, brace: !!(st.brace || st.bracing), streak: st.streak || 0, streakMax: STREAK_MAX, level: st.level, lines: lineCount(st), nextLine: 0, xp: st.xp, need: xpNeed(st.level),
      enemy: { uid: e.uid, id: e.id, name: e.name, boss: e.boss, hp: e.hp, maxHp: e.maxHp,
               atk: incoming(st, e), heavy: nextAtk(e) > e.atk, ct: e.ct, ctMax: e.ctMax, burn: e.burn,
               weakName: e.weak ? SYM[e.weak].name : '', pierce: !!(e.t2 && e.t2.indexOf('pierce') >= 0), raged: !!e.raged, elite: !!e.elite,
               traitOnly: [e.trait ? TRAITS[e.trait] : ''].concat((e.t2 || []).map(function (k) { return TRAITS2[k]; })).filter(Boolean).join(T('　')),
               weak: e.weak, trait: (e.trait ? TRAITS[e.trait] : '') + (e.weak ? (e.trait ? T('　') : '') + T('弱点: ') + SYM[e.weak].name : '') }
    };
  }

  function judge(faces) {
    var k = faces.map(kindOf);
    if (k[0] === k[1] && k[1] === k[2]) return { tier: 3, kind: k[0], members: [0, 1, 2] };
    if (k[0] === k[1]) return { tier: 2, kind: k[0], members: [0, 1] };
    if (k[1] === k[2]) return { tier: 2, kind: k[1], members: [1, 2] };
    if (k[0] === k[2]) return { tier: 2, kind: k[0], members: [0, 2] };
    return { tier: 1, kind: null, members: [] };
  }

  function buildActions(faces, role) {
    var acts = [], i;
    if (role.tier >= 2) {
      var sum = 0;
      for (i = 0; i < role.members.length; i++) sum += lvOf(faces[role.members[i]]);
      acts.push({ kind: role.kind, tier: role.tier, lv: sum, reels: role.members.slice() });
    }
    for (i = 0; i < faces.length; i++) {
      if (role.members.indexOf(i) < 0) acts.push({ kind: kindOf(faces[i]), tier: 1, lv: lvOf(faces[i]), reels: [i] });
    }
    return acts;
  }

  function openChest(st, rnd) {
    var idx = (st.area - 1) * 10 + st.stage, r = rnd(), q = rnd();
    if (r < 0.7) {
      var k = randomItem(st, function () { return q; });
      return { t: 'chest', item: k, coins: 0, msg: ITEMS[k].name + T(' を手に入れた'), s: snap(st) };
    }
    var c = 6 + idx;
    st.coins += c;
    return { t: 'chest', item: null, coins: c, msg: T('金貨 ') + c + T(' 枚を手に入れた'), s: snap(st) };
  }

  function kill(st, ev, rnd) {
    var e = st.enemy;
    var reward = Math.round(e.reward * (st.cond === 'rich' ? 1.5 : st.cond === 'lucky' ? 0.8 : 1) * (has(st, 'goldtooth') ? 1.5 : 1) * (1 + 0.15 * pk(st, 'purse')) * (1 + STREAK_COIN * (st.streak || 0)));
    st.coins += reward;
    st.kills++;
    if ((st.streak || 0) < STREAK_MAX) { st.streak = (st.streak || 0) + 1; ev.push({ t: 'streak', n: st.streak, s: snap(st) }); }   /* 勢い: 無傷で倒すたび +1 */
    ev.push({ t: 'kill', coins: reward, boss: e.boss, s: snap(st) });
    st.xp += e.reward;
    var ups = 0;
    var l0 = lineCount(st);
    while (st.xp >= xpNeed(st.level)) { st.xp -= xpNeed(st.level); st.level++; st.levelUps++; ups++; st.maxHp += HP_PER_LV; st.hp += HP_PER_LV; }
    ev.push({ t: 'xp', amount: e.reward, up: ups, s: snap(st) });
    if (lineCount(st) > l0) ev.push({ t: 'lineUp', lines: lineCount(st), s: snap(st) });   /* （ラインはマスで増える。ここはレベルでは増えない） */
    if (has(st, 'leech') && st.hp < st.maxHp) {
      var lh = Math.min(2, st.maxHp - st.hp); st.hp += lh;
      ev.push({ t: 'heal', amount: lh, s: snap(st) });
    }
    if (has(st, 'bag') && st.kills % 5 === 0) {
      var gk = randomItem(st, rnd);
      ev.push({ t: 'gift', item: gk, s: snap(st) });
    }
    if (e.boss && st.area >= AREAS.length) {
      st.won = true; st.over = true;
      ev.push({ t: 'win', s: snap(st) });
      return;
    }
    if (e.elite) st.eventQ.push('relic');
    if (e.boss) {
      st.area++; st.stage = 1; st.map = makeMap(rnd);
      st.eventQ = st.eventQ.filter(function (t) { return t !== 'map'; });   /* 余ったダメージで主まで一気に倒したとき、前の地の地図は捨てる */
      var heal = Math.round(st.maxHp * 0.3);
      st.hp = Math.min(st.maxHp, st.hp + heal);
      st.eventQ.push('relic', 'tune');                        /* 地の主を倒したら遺物、そのあと整備 */
      st.enemy = makeEnemy(st.area, st.stage, rnd, st);
      st.enemy.fresh = true;
      ev.push({ t: 'areaClear', s: snap(st) });
    } else {
      if (MAP_AFTER.indexOf(st.stage) >= 0) st.eventQ.push('map');
      st.stage++;
      if (st.stage === 10) st.eventQ.push('shop');
      st.enemy = makeEnemy(st.area, st.stage, rnd, st);
      st.enemy.fresh = true;
    }
    if (has(st, 'sandstop')) st.enemy.ct++;
    if (has(st, 'spark')) st.enemy.burn += 3;
    ev.push({ t: 'spawn', s: snap(st) });
    if (pk(st, 'start')) { st.block += 3 * pk(st, 'start'); ev.push({ t: 'block', amount: 3 * pk(st, 'start'), stun: false, s: snap(st) }); }
  }

  /* pierce: 倒して余ったダメージが次の敵に流れる。弱点は2倍（流れる分は元の値で数える） */
  function damage(st, amount, ev, rnd, o) {
    o = o || {};
    var left = amount, guard = 0;
    while (left > 0 && guard++ < 30) {
      if (st.over) break;
      var e = st.enemy;
      var armored = e.armor > 0 && !o.fire && !o.burn && !o.sure;
      if (armored) left = Math.max(1, left - e.armor);
      var weak = !o.sure && !!o.kind && e.weak === o.kind, f = weak ? 2 + 0.5 * pk(st, 'weak') + (st.cond === 'hunter' ? 1 : 0) : (st.cond === 'hunter' && !o.sure && (o.kind === 'sword' || o.kind === 'axe' || o.kind === 'fire') ? 0.8 : 1);
      var full = Math.round(left * f), dealt = Math.min(full, e.hp);
      e.hp -= dealt;
      if (e.hp > 0 && !e.raged && e.t2 && e.t2.indexOf('enrage') >= 0 && e.hp * 2 <= e.maxHp) { e.raged = true; e.ctMax = Math.max(2, e.ctMax - 1); e.ct = Math.min(e.ct, e.ctMax); ev.push({ t: 'enrage', s: snap(st) }); }
      ev.push({ t: 'dmg', amount: o.pierce ? dealt : full, big: !!o.big, burn: !!o.burn, armored: armored, weak: weak, kind: o.kind || '', s: snap(st) });
      if (e.hp <= 0) kill(st, ev, rnd);
      if (!o.pierce) break;
      left -= Math.ceil(dealt / f);
    }
  }

  function applyAct(st, a, ev, rnd) {
    var m = a.mult || 1, b = SYM[a.kind].base * a.lv, e = st.enemy, t = a.tier, n, sy = a.syn || {};
    var weapon = a.kind === 'sword' || a.kind === 'axe';
    if (weapon && has(st, 'whet')) b += 3;
    if (weapon) b += 2 * pk(st, 'blade');
    if (a.kind === 'fire') b += 2 * pk(st, 'ember');
    if (a.kind === 'shield') b += 2 * pk(st, 'guard');
    if (a.kind === 'potion') b += 2 * pk(st, 'brew');
    if (a.kind === 'coin') b += 2 * pk(st, 'purse');
    if (weapon && sy.counter) b += sy.counter;
    if (weapon || a.kind === 'fire') m *= 1 + STREAK_DMG * (st.streak || 0);
    if ((weapon || a.kind === 'fire') && st.bracing) m *= 0.5;   /* 勢いで攻撃が伸びる */
    if (a.kind === 'coin') m = a.itemMult || 1;                 /* 賭け金で金貨の払い出しは増えない */
    b = Math.round(b * m);
    if (t === 2 && has(st, 'ring')) b = Math.round(b * 1.5);
    if (t === 3 && has(st, 'anvil')) b = Math.round(b * 1.5);
    if (t === 2 && pk(st, 'combo')) b = Math.round(b * (1 + 0.3 * pk(st, 'combo')));
    if ((weapon || a.kind === 'fire') && pk(st, 'crit') && rnd() < 0.12 * pk(st, 'crit')) { b *= 2; ev.push({ t: 'crit', s: snap(st) }); }
    var wo = { kind: a.kind, fire: !!sy.flame };
    if (weapon && sy.flame) st.enemy.burn += sy.flame;
    if (weapon && sy.bounty) { st.coins += sy.bounty; ev.push({ t: 'coins', amount: sy.bounty, s: snap(st) }); }
    ev.push({ t: 'act', kind: a.kind, tier: t, name: ROLE_NAME[a.kind][t - 1], reels: a.reels || [], line: !!a.line, s: snap(st) });
    switch (a.kind) {
      case 'sword':
        if (t === 1) damage(st, b, ev, rnd, wo);
        else if (t === 2) { damage(st, b, ev, rnd, wo); damage(st, b, ev, rnd, wo); }
        else damage(st, b * 3, ev, rnd, { pierce: true, big: true, kind: 'sword', fire: wo.fire });
        break;
      case 'axe':
        if (t === 1) damage(st, b, ev, rnd, wo);
        else if (t === 2) damage(st, b * 2, ev, rnd, { big: true, kind: 'axe', fire: wo.fire });
        else if (!e.boss) damage(st, e.hp, ev, rnd, { big: true, sure: true });
        else damage(st, b * 3, ev, rnd, { big: true, kind: 'axe', fire: wo.fire });
        break;
      case 'fire':
        st.enemy.burn += (a.lv * t + pk(st, 'ember')) * (sy.liquor ? 2 : 1);
        damage(st, b * t, ev, rnd, { big: t === 3, fire: true, kind: 'fire' });
        break;
      case 'shield':
        st.block += b * t;
        if (t === 2) e.ct += 1;
        if (t === 3) e.ct = e.ctMax + 1;
        ev.push({ t: 'block', amount: b * t, stun: t === 3, s: snap(st) });
        if (pk(st, 'guard')) damage(st, Math.max(1, Math.round(b * t * GUARD_HIT * pk(st, 'guard'))), ev, rnd, { kind: 'shield' });   /* 盾で殴る */
        break;
      case 'potion':
        if (t === 3) { st.maxHp += 5; n = st.maxHp - st.hp; st.hp = st.maxHp; }
        else { n = Math.min(st.maxHp - st.hp, Math.round(b * t * (law(st, 3) ? 0.8 : 1))); st.hp += n; }
        ev.push({ t: 'heal', amount: n, s: snap(st) });
        if (sy.holy) { st.block += b * t; ev.push({ t: 'block', amount: b * t, stun: false, s: snap(st) }); }
        if (pk(st, 'brew')) damage(st, Math.max(1, Math.round(b * t * BREW_HIT * pk(st, 'brew'))), ev, rnd, { kind: 'potion' });     /* 薬を浴びせる */
        break;
      case 'coin':
        n = t === 1 ? b : t === 2 ? Math.round(b * 1.5) : b * 4;
        st.coins += n;
        ev.push({ t: 'coins', amount: n, s: snap(st) });
        if (t === 3) damage(st, n, ev, rnd, { big: true });
        else if (pk(st, 'purse')) damage(st, Math.max(1, Math.round(n * PURSE_HIT * pk(st, 'purse') * (a.betMult || 1))), ev, rnd, { kind: 'coin' });   /* 金貨を投げる */
        break;
      case 'seven':                                   /* 大当たりの絵柄。1つ: 金貨1 / 2つ: 金貨7 / 3つ: 大当たり */
        if (t < 3) { n = t === 2 ? 7 : 1; st.coins += n; ev.push({ t: 'coins', amount: n, s: snap(st) }); break; }
        st.coins += JACKPOT_COINS; n = st.maxHp - st.hp; st.hp = st.maxHp;
        ev.push({ t: 'jackpot', coins: JACKPOT_COINS, heal: n, s: snap(st) });
        damage(st, st.enemy.boss ? Math.ceil(st.enemy.maxHp * 0.5) : st.enemy.hp, ev, rnd, { big: true, sure: true, kind: 'seven' });
        break;
      case 'curse':
        n = Math.round((t === 3 ? 12 : SYM.curse.base * a.lv) * (a.betMult || 1));   /* 賭けていると呪いも重くなる */
        if (has(st, 'bell')) { st.coins += 3; ev.push({ t: 'coins', amount: 3, s: snap(st) }); break; }
        st.lastHit = { curse: true, dmg: n, hpBefore: st.hp }; st.curseDmg = (st.curseDmg || 0) + n;
        st.hp = Math.max(0, st.hp - n);
        ev.push({ t: 'selfhurt', amount: n, s: snap(st) });
        if (st.hp <= 0) { st.over = true; ev.push({ t: 'dead', s: snap(st) }); }
        break;
      default:
        if (has(st, 'blankcoin')) { st.coins += 2 * t; ev.push({ t: 'coins', amount: 2 * t, s: snap(st) }); }
        damage(st, Math.round((t === 1 ? 1 : t === 2 ? 4 : 12) * m), ev, rnd);
    }
  }

  function enemyPhase(st, ev, rnd) {
    var e = st.enemy;
    if (e.burn > 0 && !e.fresh) {
      var d = e.burn; if (!has(st, 'flint')) e.burn--;
      damage(st, d, ev, rnd, { burn: true, kind: 'fire' });
      e = st.enemy;
    }
    if (e.fresh) { e.fresh = false; return; }
    e.ct--;
    if (e.ct <= 0) {
      var heavy = nextAtk(e) > e.atk, power = incoming(st, e);
      st.block = Math.min(st.block, st.maxHp);                    /* 盾は最大HPまでしか効かない */
      var pierce = e.t2 && e.t2.indexOf('pierce') >= 0;
      var blocked = Math.min(power, pierce ? Math.floor(st.block / 2) : st.block);
      var dmg = power - blocked;
      st.block = has(st, 'bulwark') ? Math.floor((st.block - (pierce ? Math.min(st.block, blocked * 2) : blocked)) / 2) : 0;
      st.lastHit = { braced: !!st.bracing, t2: (e.t2 || []).slice(), raged: !!e.raged, id: e.id, name: e.name, trait: e.trait || '', weak: e.weak || '', power: power, blocked: blocked, dmg: dmg, heavy: heavy, hpBefore: st.hp, attacks: e.attacks + 1 };
      st.took = st.took || {}; st.took[e.id] = (st.took[e.id] || 0) + dmg;
      st.hp = Math.max(0, st.hp - dmg);
      if (dmg > 0 && st.streak > 0) { var lost = st.streak; st.streak = 0; ev.push({ t: 'streakLost', n: lost, s: snap(st) }); }
      e.ct = e.ctMax; e.attacks++;
      if (e.trait === 'grow') e.atk += e.grow;
      ev.push({ t: 'eattack', dmg: dmg, blocked: blocked, heavy: heavy, s: snap(st) });
      if (st.hp <= 0) { st.over = true; ev.push({ t: 'dead', s: snap(st) }); return; }
      if (e.trait === 'leech' && dmg > 0 && e.hp < e.maxHp) {
        var eh = Math.min(dmg, e.maxHp - e.hp); e.hp += eh;
        ev.push({ t: 'eheal', amount: eh, s: snap(st) });
      }
      if (e.trait === 'jam') {
        var open = [0, 1, 2].filter(function (r) { return !st.jam[r]; });
        if (open.length) { var jr = open[Math.floor(rnd() * open.length)]; st.jam[jr] = 1; ev.push({ t: 'jam', reel: jr, s: snap(st) }); }
      } else if (e.trait === 'curse') {
        var spots = [];
        st.reels.forEach(function (strip, r) { strip.forEach(function (f, i) { if (!f) spots.push([r, i]); }); });
        if (spots.length) { var sp = spots[Math.floor(rnd() * spots.length)]; st.reels[sp[0]][sp[1]] = F('curse', 1); ev.push({ t: 'cursed', reel: sp[0], s: snap(st) }); }
      }
      if (blocked > 0 && has(st, 'thorns')) damage(st, blocked, ev, rnd);
    } else {
      ev.push({ t: 'tick', s: snap(st) });
    }
  }

  function genOffers(st, rnd) {
    var idx = (st.area - 1) * 10 + st.stage, total = 0, i, out = [];
    for (i = 0; i < SHOP_WEIGHT.length; i++) total += SHOP_WEIGHT[i][1];
    var p3 = Math.max(0, Math.min(0.25, 0.02 * (idx - 10)));
    var p2 = Math.min(0.5, 0.04 * idx);
    for (var n = 0; n < 3; n++) {
      var r = rnd() * total, k = 'sword';
      for (i = 0; i < SHOP_WEIGHT.length; i++) { r -= SHOP_WEIGHT[i][1]; if (r < 0) { k = SHOP_WEIGHT[i][0]; break; } }
      var q = rnd(), lv = q < p3 ? 3 : q < p3 + p2 ? 2 : 1;
      if (st.cond === 'armory') { if (n === 0) k = 'axe'; else if (k === 'potion') k = 'shield'; }
      out.push({ k: k, lv: lv, price: Math.round(SYM[k].price * LV_PRICE[lv - 1] * priceMul(st)), sold: false });
    }
    var ik = ['nudge', 'respin', 'hold', 'double'][Math.floor(rnd() * 4)];
    out.push({ item: ik, price: Math.round(ITEMS[ik].price * priceMul(st)), sold: false });
    var fr = freeRelics(st);
    if (fr.length && st.relics.length < MAX_RELICS) out.push({ relic: fr[Math.floor(rnd() * fr.length)], price: Math.round(RELIC_PRICE * priceMul(st)), sold: false });
    return out;
  }

  function roll(st, rnd) {
    if (st.over || st.event || st.pending) return null;
    var idx = [];
    for (var r = 0; r < REELS; r++) idx.push(Math.floor(rnd() * FACES));
    var lv = st.bet || 0;
    while (lv > 0 && st.coins < betCost(st, lv)) lv--;         /* 払えないときは自動で下げる */
    st.bet = lv; st.coins -= betCost(st, lv);
    st.pending = { idx: idx, mult: 1, bet: BETS[lv].mult + (lv ? BET_UP * pk(st, 'discount') : 0), brace: !!st.brace };
    return { idx: idx.slice(), bet: lv };
  }
  function pendingFaces(st) {
    return st.pending.idx.map(function (i, r) { return st.reels[r][i]; });
  }
  /* 封じられたリールは空き扱い */
  function effFaces(st) {
    return pendingFaces(st).map(function (f, r) { return st.jam[r] > 0 ? null : f; });
  }
  function lineFaces(st, offs) {
    return st.pending.idx.map(function (i, r) {
      return st.jam[r] > 0 ? null : st.reels[r][(i + offs[r] + FACES) % FACES];
    });
  }
  /* 当たりライン。スロット台のレベルで増える: 中央 → +上の段 → +下の段 → +斜め2本。
     増えたラインは「2つ揃い・3つ揃い」だけが効く（バラは効かない。空きの揃いも効かない） */
  var LINE_PAY = 0.4;
  /* 最初から 横の3段（中央・上・下）。ラインのマスで 斜め＼ → 斜め／ が増え、そのあとは追加ラインの払いが上がる */
  function lineCount(st) { return 3 + Math.min(2, st.lineNodes || 0); }
  function linePay(st) { return Math.max(has(st, 'mirror') ? 0.8 : 0, LINE_PAY + 0.15 * Math.max(0, (st.lineNodes || 0) - 2)); }
  function extraLines(st) {
    var n = st.lineNodes || 0, l = [{ offs: [-1, -1, -1], name: T('上の段') }, { offs: [1, 1, 1], name: T('下の段') }];
    if (n >= 1) l.push({ offs: [-1, 0, 1], name: T('斜め') });
    if (n >= 2) l.push({ offs: [1, 0, -1], name: T('斜め') });
    return l;
  }
  /* 中央の段で隣り合う絵柄から相乗効果を決め、効く側の行動に付ける */
  function findSynergies(st, faces, acts) {
    var bond = pk(st, 'bond');
    var out = [];
    for (var i = 0; i < REELS - 1; i++) {
      var a = faces[i], b = faces[i + 1], ka = kindOf(a), kb = kindOf(b);
      var id = SYN_PAIR[[ka, kb].sort().join('+')];
      if (!id) continue;
      var tr = SYN_TARGET[id].indexOf(ka) >= 0 ? i : i + 1, src = tr === i ? b : a;
      var act = null;
      for (var j = 0; j < acts.length; j++) if (!acts[j].line && acts[j].reels.indexOf(tr) >= 0) act = acts[j];
      if (!act) continue;
      act.syn = act.syn || {};
      if (id === 'flame') act.syn.flame = (act.syn.flame || 0) + lvOf(src) + bond;
      else if (id === 'counter') act.syn.counter = (act.syn.counter || 0) + Math.round(SYM.shield.base * lvOf(src) * (1 + 0.5 * bond));
      else if (id === 'bounty') act.syn.bounty = (act.syn.bounty || 0) + Math.round(SYM.coin.base * lvOf(src) * 2 * (1 + 0.5 * bond));
      else act.syn[id] = true;
      out.push({ id: id, name: SYNERGY[id].name, reels: [i, i + 1] });
    }
    return out;
  }
  function preview(st) {
    var role = judge(effFaces(st));
    return { role: role, name: role.tier >= 2 ? ROLE_NAME[role.kind][role.tier - 1] : '', mult: st.pending.mult * st.pending.bet };
  }
  /* 止まったあと、攻撃の前に使う道具 */
  function useItem(st, k, reel, dir, rnd) {
    var p = st.pending;
    if (!p || !(st.items[k] > 0)) return false;
    if (k === 'nudge') {
      if (dir !== 1 && dir !== -1) return false;
      p.idx[reel] = (p.idx[reel] + dir + FACES) % FACES;
    } else if (k === 'respin') {
      p.idx[reel] = (p.idx[reel] + 1 + Math.floor(rnd() * (FACES - 1))) % FACES;
    } else if (k === 'hold') {
      for (var r2 = 0; r2 < REELS; r2++) if (r2 !== reel) p.idx[r2] = (p.idx[r2] + 1 + Math.floor(rnd() * (FACES - 1))) % FACES;
    } else if (k === 'double') {
      if (p.mult > 1) return false;
      p.mult = 2;
    } else return false;
    st.items[k]--;
    return true;
  }
  function makeEvent(st, type, rnd) {
    if (type === 'shop') return { type: 'shop', offers: genOffers(st, rnd) };
    if (type === 'relic') {
      var opts = pickSome(freeRelics(st), 3, rnd);
      return opts.length ? { type: 'relic', options: opts } : { type: 'shop', offers: genOffers(st, rnd) };
    }
    if (type === 'tune') return { type: 'tune', removes: TUNE_REMOVES };
    if (type === 'map') return { type: 'map', col: st.map.col + 1, options: mapReach(st) };
    var pool = ['shop', 'spring', 'smith', 'gamble', 'chest', 'shrine'];
    var a = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    var b = pool[Math.floor(rnd() * pool.length)];
    return { type: 'fork', options: [a, b] };
  }
  /* 次のできごとを開く。レベルアップが先、そのあと道中のできごと */
  function nextEvent(st, rnd) {
    if (st.levelUps > 0) {
      var opts = boardOpen(st);
      st.levelUps--;
      if (opts.length) { st.event = { type: 'level', options: opts }; return true; }
    }
    if (st.eventQ && st.eventQ.length) { st.event = makeEvent(st, st.eventQ.shift(), rnd); return true; }
    return false;
  }
  /* i はマスのキー（'x,y'）か、options の番号 */
  function chooseLevel(st, i, rnd) {
    var e = st.event;
    if (!e || e.type !== 'level') return null;
    var key = typeof i === 'number' ? e.options[i] : i;
    if (!key || e.options.indexOf(key) < 0) return null;
    var n = BOARD.filter(function (m) { return m.key === key; })[0], id = n.perk;
    st.board[key] = true;
    if (id === 'line') st.lineNodes++;
    else { var add = Math.min(NODE_STACK, PERKS[id].max - pk(st, id)); st.perks[id] = pk(st, id) + add; if (id === 'heart') { st.maxHp += 8 * add; st.hp += 8 * add; } }
    st.event = null;
    nextEvent(st, rnd);
    return id;
  }
  function resolve(st, rnd) {
    var p = st.pending;
    if (!p || st.over) return null;
    var faces = effFaces(st), ev = [], i;
    var role = judge(faces), acts = buildActions(faces, role);
    findSynergies(st, faces, acts).forEach(function (sn) { ev.push({ t: 'synergy', id: sn.id, name: sn.name, reels: sn.reels, s: snap(st) }); });
    extraLines(st).forEach(function (ln) {
      var lf = lineFaces(st, ln.offs), lr = judge(lf);
      if (lr.tier >= 2 && lr.kind !== 'blank') { var la = buildActions(lf, lr)[0]; la.line = ln.name; la.offs = ln.offs; acts.push(la); }
    });
    st.bracing = !!p.brace; st.brace = false;
    st.pending = null;
    for (i = 0; i < acts.length && !st.over; i++) {
      var lm = acts[i].line ? linePay(st) : 1;                       // 追加ラインの払い出しは控えめ
      acts[i].mult = p.mult * (p.bet || 1) * lm; acts[i].itemMult = p.mult * lm; acts[i].betMult = p.bet || 1;
      if (acts[i].line) ev.push({ t: 'line', name: acts[i].line, tier: acts[i].tier, offs: acts[i].offs, reels: acts[i].reels, s: snap(st) });
      applyAct(st, acts[i], ev, rnd);
    }
    for (i = 0; i < REELS; i++) if (st.jam[i] > 0) st.jam[i]--;
    if (!st.over) enemyPhase(st, ev, rnd);
    st.bracing = false;
    st.spins++;
    if (!st.over && nextEvent(st, rnd)) ev.push({ t: 'event', s: snap(st) });
    return ev;
  }
  function spin(st, rnd) { return roll(st, rnd) ? resolve(st, rnd) : null; }
  /* 今の出目で攻撃したらどうなるかの見込み。状態は変えない */
  function forecast(st) {
    if (!st.pending) return null;
    var keep = uid, c = JSON.parse(JSON.stringify(st));
    var ev = resolve(c, function () { return 0.5; });
    uid = keep;
    var f = { dmg: 0, block: 0, heal: 0, coins: 0, self: 0, kills: 0, incoming: null, syn: [], weak: false };
    ev.forEach(function (e) {
      if (e.t === 'dmg') { f.dmg += e.amount; if (e.weak) f.weak = true; }
      else if (e.t === 'synergy') f.syn.push(e.name);
      else if (e.t === 'block') f.block += e.amount;
      else if (e.t === 'heal') f.heal += e.amount;
      else if (e.t === 'coins') f.coins += e.amount;
      else if (e.t === 'selfhurt') f.self += e.amount;
      else if (e.t === 'kill') f.kills++;
      else if (e.t === 'eattack') f.incoming = e.dmg;
    });
    return f;
  }

  function chooseFork(st, i, rnd) {
    var e = st.event;
    if (!e || e.type !== 'fork') return null;
    return enterSite(st, e.options[i], rnd);
  }
  /* 地図で次の場所を選ぶ。lane は 0〜2 */
  function chooseMap(st, lane, rnd) {
    var e = st.event;
    if (!e || e.type !== 'map' || e.options.indexOf(lane) < 0) return null;
    var c = e.col, k = st.map.cols[c][lane], real = k;
    if (k === 'mystery') { var mp = ['spring', 'chest', 'gamble', 'shrine', 'smith', 'elite']; real = mp[Math.floor(rnd() * mp.length)]; }
    st.map.col = c; st.map.lane = lane; st.map.got[c] = real; st.map.path.push(lane);
    var res = enterSite(st, real, rnd); res.mystery = k === 'mystery';
    return res;
  }
  /* 強敵: 次に戦う敵を手強くする。体力1.6倍・攻撃1.25倍・金貨2倍、倒せば遺物 */
  function makeElite(st, rnd) {
    var e = makeEnemy(st.area, st.stage, rnd, st);
    e.hp = e.maxHp = Math.round(e.hp * 1.6); e.atk = Math.max(1, Math.round(e.atk * 1.25)); e.grow = Math.max(1, Math.round(e.atk * 0.25));
    e.reward *= 2; e.elite = true; e.name = T('手強い') + e.name; e.fresh = true;
    if (has(st, 'sandstop')) e.ct++;
    if (has(st, 'spark')) e.burn += 3;
    st.enemy = e;
  }
  function enterSite(st, k, rnd) {
    if (k === 'elite') { st.event = null; makeElite(st, rnd); return { type: k, msg: st.enemy.name + T(' が待ち構えている。倒せば遺物を1つ選べる。') }; }
    if (k === 'shop') { st.event = makeEvent(st, 'shop', rnd); return { type: k }; }
    if (k === 'smith' || k === 'gamble') { st.event = { type: k }; return { type: k }; }
    st.event = null;
    if (k === 'shrine') {
      var fr = freeRelics(st);
      if (st.hp <= 8) return { type: k, msg: T('捧げる血が足りない。祠は黙っている') };
      if (!fr.length) return { type: k, msg: T('祠は空だった') };
      var rid = fr[Math.floor(rnd() * fr.length)];
      st.hp -= 8; st.relics.push(rid);
      return { type: k, relic: rid, msg: T('HPを8捧げ、') + RELICS[rid].name + T(' を得た。') + RELICS[rid].desc };
    }
    if (k === 'spring') {
      st.maxHp += SPRING_MAX; st.hp += SPRING_MAX;
      var h = Math.min(st.maxHp - st.hp, Math.round(st.maxHp * SPRING_HEAL));
      st.hp += h;
      return { type: k, msg: T('最大HPが ') + SPRING_MAX + T(' 増え、') + (h > 0 ? T('HPが ') + h + T(' 回復した') : T('すでに元気だった')) };
    }
    return { type: k, msg: openChest(st, rnd).msg };
  }
  function smith(st, reel, face) {
    var f = st.reels[reel][face];
    if (!st.event || st.event.type !== 'smith' || !f || f.lv >= 3) return false;
    f.lv++; st.event = null;
    return true;
  }
  function gamble(st, rnd) {
    var stake = Math.floor(st.coins / 2);
    if (!st.event || st.event.type !== 'gamble' || stake < 1) return null;
    var win = rnd() < 0.45, delta = win ? stake * 2 : -stake;
    st.coins += delta; st.event = null;
    return { win: win, stake: stake, delta: delta };
  }
  function buy(st, offerI, reel, face) {
    var o = st.event && st.event.offers && st.event.offers[offerI];
    if (!o || o.item || o.sold || st.coins < o.price) return false;
    if (reel === 'bag') {                                      /* 袋の空きへ直接 */
      var bi = st.bag.indexOf(null); if (bi < 0) return false;
      st.coins -= o.price; st.bag[bi] = F(o.k, o.lv); o.sold = true; return true;
    }
    var old = st.reels[reel][face];
    if (old && old.k !== 'curse') { var bj = st.bag.indexOf(null); if (bj < 0) return false; st.bag[bj] = old; }
    st.coins -= o.price;
    st.reels[reel][face] = F(o.k, o.lv);
    o.sold = true;
    return true;
  }
  /* 並べ替え: a, b は {r, f}（リールの面）か {b}（袋の枠）。袋⇔面は闇市と整備で、面⇔面は整備だけ */
  function arrange(st, a, b) {
    var t = st.event && st.event.type;
    if (t !== 'shop' && t !== 'tune') return false;
    var inBag = function (x) { return x.b != null; };
    if (inBag(a) && inBag(b)) { if (a.b === b.b) return false; var z = st.bag[a.b]; st.bag[a.b] = st.bag[b.b]; st.bag[b.b] = z; return true; }
    if (!inBag(a) && !inBag(b) && t !== 'tune') return false;
    var get = function (x) { return inBag(x) ? st.bag[x.b] : st.reels[x.r][x.f]; };
    var set = function (x, v) { if (inBag(x)) st.bag[x.b] = v; else st.reels[x.r][x.f] = v; };
    var va = get(a), vb = get(b);
    if (!va && !vb) return false;
    if ((inBag(b) && va && va.k === 'curse') || (inBag(a) && vb && vb.k === 'curse')) return false;
    if (!inBag(a) && !inBag(b) && a.r === b.r && a.f === b.f) return false;
    set(a, vb); set(b, va);
    return true;
  }
  function buyItem(st, offerI) {
    var o = st.event && st.event.offers && st.event.offers[offerI];
    if (!o || !(o.item || o.relic) || o.sold || st.coins < o.price) return false;
    st.coins -= o.price;
    if (o.relic) st.relics.push(o.relic);
    else st.items[o.item] = Math.min(9, st.items[o.item] + 1);
    o.sold = true;
    return true;
  }
  function chooseRelic(st, i) {
    var e = st.event;
    if (!e || e.type !== 'relic' || !e.options[i]) return null;
    var id = e.options[i];
    st.relics.push(id); st.event = null;
    return id;
  }
  /* 整備: どのリールのどの面とも入れ替えられる */
  function tuneSwap(st, r1, f1, r2, f2) {
    if (!st.event || st.event.type !== 'tune') return false;
    if (r1 === r2 && f1 === f2) return false;
    var a = st.reels[r1][f1]; st.reels[r1][f1] = st.reels[r2][f2]; st.reels[r2][f2] = a;
    return true;
  }
  function tuneRemove(st, r, f) {
    var e = st.event;
    if (!e || e.type !== 'tune' || !(e.removes > 0) || !st.reels[r][f]) return false;
    st.reels[r][f] = null; e.removes--;
    return true;
  }
  function leave(st, rnd) { st.event = null; nextEvent(st, rnd || Math.random); }

  /* 絵柄ごとの相乗効果の手がかり。known を渡すと、見つけたものだけ文にして、残りは数だけ出す */
  var SYN_HINT = {
    sword:  [['flame', T('炎: 鎧無視')], ['counter', T('盾: 追加ダメージ')], ['bounty', T('金貨: 金貨を得る')]],
    axe:    [['flame', T('炎: 鎧無視')], ['counter', T('盾: 追加ダメージ')], ['bounty', T('金貨: 金貨を得る')]],
    fire:   [['flame', T('剣/斧: 炎の刃')], ['liquor', T('薬: 火傷2倍')]],
    shield: [['counter', T('剣/斧: 反撃')], ['holy', T('薬: 回復が盾にもなる')]],
    potion: [['holy', T('盾: 盾も得る')], ['liquor', T('炎: 火傷2倍')]],
    coin:   [['bounty', T('剣/斧: 賞金首')]]
  };
  function synHint(k, known) {
    var h = SYN_HINT[k]; if (!h) return '';
    var got = h.filter(function (x) { return !known || known[x[0]]; }).map(function (x) { return x[1]; }), rest = h.length - got.length;
    return (got.length ? T('隣に') + got.join(' / ') : '') + (rest ? (got.length ? T('。') : '') + T('隣に置くと何か起きる絵柄があと ') + rest + T(' つ（未発見）') : '');
  }
  function describe(k, lv, known) {
    var b = SYM[k].base * lv, sh = synHint(k, known);
    switch (k) {
      case 'sword':  return b + T('ダメージ。3つで次の敵まで貫く。') + sh;
      case 'axe':    return b + T('ダメージ。3つで一撃必殺。') + sh;
      case 'fire':   return b + T('ダメージと火傷。鎧を無視。') + sh;
      case 'shield': return T('次の攻撃を') + b + T('防ぐ。揃うと敵の攻撃が遅れる。') + sh;
      case 'potion': return T('HPを') + b + T('回復。3つで全回復と最大HP増。') + sh;
      case 'coin':   return T('金貨{n}枚（賭け金では増えない）。3つで大金と同額ダメージ。', {n: b}) + sh;
      case 'seven':  return T('1つで金貨1、2つで金貨7。3つそろうと大当たり: 金貨77、全回復、敵を一撃（主は体力の半分）。闇市で上書きすると消える');
      case 'curse':  return T('中央に出ると自分が') + b + T('ダメージ。賭けていると重くなる。闇市で上書きして消せる');
      default:       return T('素手で1ダメージ');
    }
  }

  var api = {
    REELS: REELS, FACES: FACES, SYM: SYM, ROLE_NAME: ROLE_NAME,
    GIFT_MAX: GIFT_MAX, giftOf: giftOf, giftDesc: giftDesc, keepable: keepable, bumpUid: function (n) { if (n > uid) uid = n; }, ITEMS: ITEMS, EVENTS: EVENTS, RELICS: RELICS, AREAS: AREAS, CLAN: CLAN, clanBoss: clanBoss, BETS: BETS, SYNERGY: SYNERGY, deathReport: deathReport, TRAITS: TRAITS, CONDS: CONDS, LAWS: LAWS, chooseOmen: chooseOmen, setBrace: setBrace, MOBS: MOBS, LOADOUTS: LOADOUTS, UNLOCKS: UNLOCKS, unlockName: unlockName, lockedRelics: lockedRelics, openLoadouts: openLoadouts, PERKS: PERKS, BOARD: BOARD, nodeInfo: nodeInfo, boardOpen: boardOpen, chooseLevel: chooseLevel, xpNeed: xpNeed, betCost: betCost, setBet: setBet, chooseRelic: chooseRelic, forecast: forecast,
    newGame: newGame, spin: spin, roll: roll, preview: preview, useItem: useItem, resolve: resolve,
    chooseFork: chooseFork, chooseMap: chooseMap, arrange: arrange, BAG_MAX: BAG_MAX, tuneSwap: tuneSwap, tuneRemove: tuneRemove, mapReach: mapReach, MAP_AFTER: MAP_AFTER, nextEvent: nextEvent, smith: smith, gamble: gamble, buy: buy, buyItem: buyItem, leave: leave,
    snap: snap, describe: describe, kindOf: kindOf, lvOf: lvOf
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof window !== 'undefined' ? window : this);
