/* オープニング。タップで台詞を送る。スキップで飛ばせる。
   舞台は横400×縦240ドット（背景の高さに合わせる）を画面の幅に拡大して見せる */
(function () {
  var VW = 320, VH = 240;
  var HERO = { src: 'hero.png', w: 190, h: 216, ax: 84, ay: 204, a: { idle: [0, 4, 240], walk: [4, 4, 110], pull: [8, 6, 90], jump: [14, 6, 90], hurt: [20, 3, 140] } };
  var MOUNT = { src: 'mount.png', w: 320, h: 210, ax: 110, ay: 200, a: { idle: [0, 4, 260], walk: [4, 4, 80], joy: [45, 5, 120] } };
  var root, view, world, bgEl, box, nameEl, textEl, skipBtn, tapEl;
  var ac = null, dead = false, waiting = null, typing = null, done = null, timers = [];

  /* ---------- 音 ---------- */
  function tone(f, d, type, vol, at) {
    if (!ac) return;
    try {
      var t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(vol || 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) {}
  }
  function slide(f1, f2, d, type, vol) {
    if (!ac) return;
    try {
      var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(vol || 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) {}
  }
  function noise(d, vol) {
    if (!ac) return;
    try {
      var n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0);
      for (var i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol || 0.12;
      s.connect(g); g.connect(ac.destination); s.start();
    } catch (e) {}
  }
  var SFX = {
    bang: function () { noise(0.25, 0.22); tone(70, 0.25, 'sawtooth', 0.1); },
    bonk: function () { tone(220, 0.08, 'square', 0.08); tone(160, 0.15, 'square', 0.06, 0.05); noise(0.08, 0.1); },
    toss: function () { slide(300, 1200, 0.35, 'triangle', 0.06); },
    fall: function () { slide(900, 120, 0.5, 'triangle', 0.05); },
    thud: function () { noise(0.15, 0.18); tone(60, 0.2, 'sine', 0.15); },
    spin: function () { for (var i = 0; i < 8; i++) tone(500 + (i % 3) * 120, 0.05, 'square', 0.03, i * 0.07); },
    lose: function () { tone(392, 0.15, 'square', 0.05); tone(330, 0.15, 'square', 0.05, 0.16); tone(262, 0.4, 'square', 0.05, 0.32); },
    jaan: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.06, i * 0.09); }); },
    pop: function () { slide(400, 900, 0.08, 'square', 0.05); },
    clang: function () { tone(1400, 0.3, 'triangle', 0.05); tone(1900, 0.25, 'triangle', 0.03, 0.02); },
    sob: function () { slide(500, 380, 0.25, 'sine', 0.05); setTimeout(function () { slide(480, 360, 0.3, 'sine', 0.05); }, 280); },
    magic: function () { for (var i = 0; i < 12; i++) tone(600 + i * 90, 0.12, 'triangle', 0.04, i * 0.05); },
    coin: function () { tone(988, 0.08, 'square', 0.05); tone(1319, 0.3, 'square', 0.05, 0.08); },
    dash: function () { noise(0.3, 0.08); slide(200, 600, 0.25, 'sawtooth', 0.03); },
    fanfare: function () { [[523, 0], [523, .12], [523, .24], [659, .36], [784, .6], [659, .78], [784, .9], [1047, 1.1]].forEach(function (n) { tone(n[0], 0.3, 'square', 0.05, n[1]); }); },
    blip: function () { tone(880, 0.02, 'square', 0.015); },
    tick: function () { for (var i = 0; i < 3; i++) tone(700 + i * 60, 0.03, 'square', 0.012, i * 0.06); },
    lever: function () { slide(200, 90, 0.12, 'square', 0.05); },
    stop: function () { tone(180, 0.06, 'square', 0.06); noise(0.04, 0.06); },
    reach: function () { for (var i = 0; i < 6; i++) tone(440 * Math.pow(1.12, i), 0.12, 'square', 0.04, i * 0.1); },
    laugh: function () { for (var i = 0; i < 3; i++) tone(240 - i * 20, 0.1, 'sawtooth', 0.04, i * 0.16); }
  };

  /* ---------- 待つ・台詞 ---------- */
  function sleep(ms) { return new Promise(function (ok, ng) { if (dead) return ng('skip'); timers.push(setTimeout(function () { dead ? ng('skip') : ok(); }, ms)); }); }
  function tapOrWait(ms) {
    return new Promise(function (ok, ng) {
      if (dead) return ng('skip');
      var t = setTimeout(fin, ms); timers.push(t);
      waiting = fin;
      function fin() { clearTimeout(t); waiting = null; dead ? ng('skip') : ok(); }
    });
  }
  function say(name, text, hold) {
    nameEl.textContent = name || ''; box.className = 'opbox on' + (name ? '' : ' narr');
    textEl.textContent = '';
    return new Promise(function (ok, ng) {
      if (dead) return ng('skip');
      var i = 0;
      typing = function () { i = text.length; textEl.textContent = text; };
      (function step() {
        if (dead) return ng('skip');
        if (i >= text.length) { typing = null; tapEl.classList.add('on'); tapOrWait(hold || (1100 + text.length * 70)).then(function () { tapEl.classList.remove('on'); ok(); }, ng); return; }
        i++; textEl.textContent = text.slice(0, i); if (i % 2) SFX.blip();
        timers.push(setTimeout(step, 38));
      })();
    });
  }
  function hush() { box.className = 'opbox'; }

  /* ---------- 役者 ---------- */
  function actor(o) {
    var el = document.createElement('div'), inner = document.createElement('div'), sheet = o.sheet, c;
    el.className = 'opa'; inner.className = 'opi';
    if (sheet) { c = document.createElement('canvas'); c.width = sheet.w; c.height = sheet.h; inner.appendChild(c); }
    else { c = document.createElement('img'); c.src = o.src; c.alt = ''; inner.appendChild(c); }
    el.appendChild(inner); world.appendChild(el);
    var a = { el: el, inner: inner, c: c, s: o.s || 1, x: o.x, y: o.y, sheet: sheet, anim: null, timer: 0, z: o.z || 1,
      ax: sheet ? sheet.ax : (o.ax != null ? o.ax : o.w / 2), ay: sheet ? sheet.ay : (o.ay != null ? o.ay : o.h), w: sheet ? sheet.w : o.w, h: sheet ? sheet.h : o.h, flip: !!o.flip };
    c.style.width = a.w * a.s + 'px'; c.style.height = a.h * a.s + 'px';
    el.style.zIndex = a.z; inner.style.transformOrigin = (a.ax * a.s) + 'px ' + (a.ay * a.s) + 'px';
    place(a); if (a.flip) inner.style.scale = '-1 1';
    if (sheet) play(a, 'idle');
    return a;
  }
  function tf(a, x, y) { return 'translate(' + (x - a.ax * a.s) + 'px,' + (y - a.ay * a.s) + 'px)'; }
  function place(a) { a.el.style.transform = tf(a, a.x, a.y); }
  function frame(a, i) { var g = a.c.getContext('2d'), im = IMG[a.sheet.src]; g.clearRect(0, 0, a.w, a.h); if (im) g.drawImage(im, i * a.w, 0, a.w, a.h, 0, 0, a.w, a.h); }
  function play(a, name, once) {
    var d = a.sheet.a[name], k = 0; clearInterval(a.timer); a.anim = name; frame(a, d[0]);
    a.timer = setInterval(function () { k++; if (once && k >= d[1]) { clearInterval(a.timer); return; } frame(a, d[0] + (k % d[1])); }, d[2]);
  }
  function hold(a, name, i) { var d = a.sheet.a[name]; clearInterval(a.timer); frame(a, d[0] + i); }
  function move(a, x, y, ms, ease) {
    var from = tf(a, a.x, a.y); a.x = x; a.y = y;
    var an = a.el.animate([{ transform: from }, { transform: tf(a, x, y) }], { duration: ms, easing: ease || 'linear', fill: 'forwards' });
    return an.finished.then(function () { place(a); an.cancel(); });
  }
  function arc(a, x, y, peak, ms, spin) {          // 放物線で飛ばす
    var x0 = a.x, y0 = a.y, ks = [], n = 14;
    for (var i = 0; i <= n; i++) { var t = i / n, px = x0 + (x - x0) * t, py = y0 + (y - y0) * t - peak * 4 * t * (1 - t); ks.push({ transform: tf(a, px, py) }); }
    a.x = x; a.y = y;
    var an = a.el.animate(ks, { duration: ms, fill: 'forwards' });
    if (spin) a.inner.animate([{ rotate: '0deg' }, { rotate: spin + 'deg' }], { duration: ms, fill: 'forwards' });
    return an.finished.then(function () { place(a); an.cancel(); });
  }
  function jiggle(a, ms, amt) { return a.inner.animate([{ translate: '0 0' }, { translate: (amt || 2) + 'px 0' }, { translate: -(amt || 2) + 'px 0' }, { translate: '0 0' }], { duration: 90, iterations: Math.ceil(ms / 90) }).finished; }
  function squash(a) { return a.inner.animate([{ scale: (a.flip ? '-1' : '1') + ' 1' }, { scale: (a.flip ? '-1.2' : '1.2') + ' .8' }, { scale: (a.flip ? '-.9' : '.9') + ' 1.1' }, { scale: (a.flip ? '-1' : '1') + ' 1' }], { duration: 320, easing: 'ease-out' }).finished; }
  function face(a, left) { a.flip = left; a.inner.style.scale = left ? '-1 1' : '1 1'; }
  function gone(a) { clearInterval(a.timer); if (a.el.parentNode) a.el.parentNode.removeChild(a.el); }
  function fadeOut(a, ms) { return a.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).finished; }

  /* ---------- 演出 ---------- */
  function sfxText(t, x, y, cls) {
    var el = document.createElement('div'); el.className = 'opfx ' + (cls || ''); el.textContent = t;
    el.style.left = x + 'px'; el.style.top = y + 'px'; world.appendChild(el);
    el.animate([{ transform: 'translate(-50%,-50%) scale(.2) rotate(-12deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.25) rotate(4deg)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-3deg)', opacity: 1, offset: .5 }, { transform: 'translate(-50%,-60%) scale(1) rotate(-3deg)', opacity: 0 }], { duration: 1100, fill: 'forwards' })
      .finished.then(function () { el.remove(); });
  }
  function shake(ms, amt) { amt = amt || 4; return view.animate([{ translate: '0 0' }, { translate: amt + 'px ' + (-amt / 2) + 'px' }, { translate: -amt + 'px ' + (amt / 2) + 'px' }, { translate: '0 0' }], { duration: 70, iterations: Math.ceil(ms / 70) }).finished; }
  function flash(ms, color) { var f = document.createElement('div'); f.className = 'opflash'; f.style.background = color || '#fff'; view.appendChild(f); return f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).finished.then(function () { f.remove(); }); }
  function smoke(x, y, n, ms) {
    var all = [];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('div'), r = 14 + Math.random() * 18, dx = (Math.random() - .5) * 70, dy = -Math.random() * 50;
      p.className = 'opsmoke'; p.style.width = p.style.height = r + 'px'; p.style.left = (x - r / 2) + 'px'; p.style.top = (y - r / 2 - 20) + 'px'; world.appendChild(p);
      all.push(p.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.6)', opacity: 1, offset: .5 }, { transform: 'translate(' + dx * 1.3 + 'px,' + (dy - 10) + 'px) scale(1.9)', opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished.then(function () { this.remove(); }.bind(p)));
    }
    return Promise.all(all);
  }
  function stars(a) {                                   // 頭の上を回る星
    var el = document.createElement('div'); el.className = 'opfx small'; el.textContent = '★ ★'; el.style.left = a.x + 'px'; el.style.top = (a.y - 92) + 'px'; world.appendChild(el);
    el.animate([{ transform: 'translate(-50%,0) rotate(0)' }, { transform: 'translate(-50%,0) rotate(360deg)' }], { duration: 700, iterations: 3 }).finished.then(function () { el.remove(); });
  }
  /* 台のリール窓に3本のリールを重ねて回す。絵柄は icons.png（44×44のマス）から借りる */
  var REEL_ICON = { sword: 0, potion: 4, coin: 5, curse: 6, seven: 34 }, REEL_ORDER = ['seven', 'coin', 'sword', 'potion', 'curse'];
  function reels(a, start) {
    var box = document.createElement('div'); box.className = 'opreels';
    box.style.left = (12 * a.s) + 'px'; box.style.top = (28 * a.s) + 'px'; box.style.width = (45 * a.s) + 'px'; box.style.height = (24 * a.s) + 'px';
    a.inner.appendChild(box);
    var CW = 15, CH = 24, SZ = 13, STEP = 15;
    var R = [0, 1, 2].map(function (i) {
      var c = document.createElement('canvas'); c.width = CW; c.height = CH; box.appendChild(c);
      return { c: c, pos: REEL_ORDER.indexOf(start[i]) * STEP, spinning: false, target: null, bounce: 0 };
    });
    function draw(r) {
      var g = r.c.getContext('2d'), im = IMG['icons.png']; g.fillStyle = '#efe6d2'; g.fillRect(0, 0, CW, CH); g.imageSmoothingEnabled = false;
      var n = REEL_ORDER.length, total = n * STEP, p = ((r.pos % total) + total) % total;
      for (var k = -2; k <= 2; k++) {
        var idx = ((Math.floor(p / STEP) + k) % n + n) % n, y = CH / 2 - SZ / 2 + k * STEP - (p % STEP);
        if (im) g.drawImage(im, REEL_ICON[REEL_ORDER[idx]] * 44, 0, 44, 44, 1, Math.round(y), SZ, SZ);
      }
      g.fillStyle = 'rgba(40,24,16,.35)'; g.fillRect(0, 0, CW, 3); g.fillRect(0, CH - 3, CW, 3);
    }
    R.forEach(draw);
    var raf = 0;
    function loop() {
      var any = false;
      R.forEach(function (r) {
        if (r.spinning) { r.pos += r.slow ? 2 : 5; any = true; }
        else if (r.target != null) {
          var n = REEL_ORDER.length * STEP, want = r.target, d = ((want - r.pos) % n + n) % n;
          if (d > 1) { r.pos += Math.min(d, 3); any = true; } else { r.pos = want; r.target = null; }
        }
        draw(r);
      });
      if (any && !dead) raf = requestAnimationFrame(loop);
    }
    return {
      spin: function () { R.forEach(function (r) { r.spinning = true; r.slow = false; }); cancelAnimationFrame(raf); loop(); },
      slow: function (i) { R[i].slow = true; },
      stop: function (i, sym, slowEnd) { var r = R[i]; r.spinning = false; r.target = REEL_ORDER.indexOf(sym) * STEP; if (slowEnd) R[i].slow = true; cancelAnimationFrame(raf); loop(); }
    };
  }
  function scene(bg, camX) {
    world.getAnimations().forEach(function (an) { an.cancel(); });   /* 前の場面のカメラ移動を残さない */
    world.innerHTML = ''; bgEl = document.createElement('img'); bgEl.className = 'opbg'; bgEl.src = bg; bgEl.alt = ''; world.appendChild(bgEl);
    world.style.translate = (-camX) + 'px 0';
    return view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' }).finished;
  }
  function blackout(ms) { return view.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms || 400, fill: 'forwards' }).finished; }

  /* ---------- 台本 ---------- */
  var SON = T('ぐうたら息子'), MOM = T('母'), SW = T('剣');
  async function story() {
    // 1. 博打小屋。台が横一列に並び、常連が座っている
    await scene('op_hut.png', 60);
    var M = [110, 195, 280, 365], slots = M.map(function (x) { return actor({ src: 'op_oldslot.png', w: 90, h: 100, x: x, y: 214, s: 0.85, z: 1 }); });
    var slot = slots[2];
    var maid = actor({ src: 'op_barmaid.png', w: 71, h: 88, x: 430, y: 240, s: 0.74, z: 5 });   // 手前の通路を横切る
    var bud = opOpts.buddies || [];
    var merch = bud.length > 0 ? null : actor({ src: 'op_merchant.png', w: 70, h: 90, x: 112, y: 228, s: 0.8, z: 2 });
    var hood = bud.length > 1 ? null : actor({ src: 'op_hood.png', w: 56, h: 80, x: 196, y: 228, s: 0.8, z: 2 });
    denBuddies(bud, [110, 196]);
    if (!merch) merch = { inner: document.createElement('div') };
    if (!hood) hood = { inner: document.createElement('div') };
    var old = actor({ src: 'op_oldman.png', w: 69, h: 88, x: 352, y: 228, s: 0.8, z: 2, flip: true });
    var son = actor({ sheet: HERO, x: 226, y: 228, s: 0.62, z: 3 });
    var rl = reels(slot, ['seven', 'coin', 'curse']);
    var hum = setInterval(function () { if (!dead) { jiggle(slots[0], 300, 1); SFX.tick(); } }, 1700);
    timers.push(hum);
    move(maid, 10, 240, 11000);
    await say('', T('街はずれの博打小屋。今夜も満席だ。'));
    await say(SON, T('あと1回……あと1回だけ……'));
    // 回す: 1本目と2本目が7で揃ってリーチ、3本目はドクロで外れ
    play(son, 'pull', true); await sleep(200); SFX.lever(); jiggle(slot, 300, 1);
    rl.spin(); SFX.spin();
    await sleep(800); rl.stop(0, 'seven'); SFX.stop();
    await sleep(450); rl.stop(1, 'seven'); SFX.stop();
    await sleep(150); SFX.reach(); rl.slow(2); sfxText(T('リーチ！'), 271, 96, 'gold'); hold(son, 'jump', 0);
    await sleep(1600); rl.stop(2, 'curse', true); SFX.stop();
    await sleep(350); SFX.lose(); sfxText(T('ハズレ'), 271, 100, 'gray'); hold(son, 'hurt', 2); jiggle(hood, 400, 1);
    await sleep(500);
    await say(T('常連のじいさん'), T('ぼうず、もうあきらめな。'));
    await say(T('常連のじいさん'), T('その台はな、今夜まだ一度も当たっちゃいねぇ。'));
    await say(SON, T('まだだ……まだ財布に……'));
    jiggle(son, 500, 1);
    await say(SON, T('……からっぽだ。'));
    sfxText(T('カッカッカ！'), 352, 120); SFX.laugh(); jiggle(old, 600, 1);
    await sleep(900);
    clearInterval(hum);
    hush(); SFX.bang(); shake(350, 5); sfxText(T('バーン！'), 350, 90, 'red');
    var mom = actor({ src: 'op_mom.png', w: 84, h: 104, x: 470, y: 228, s: 0.82, flip: true, z: 4 });
    await move(mom, 320, 228, 380, 'ease-out');
    jiggle(old, 300, 2); jiggle(merch, 300, 2);
    await say(MOM, T('また博打小屋かい！！ この、ぐうたら息子！'));
    face(son, false); jiggle(son, 400, 2);
    await move(mom, 270, 228, 200, 'ease-in');
    mom.inner.animate([{ rotate: '0deg' }, { rotate: '-25deg' }, { rotate: '10deg' }, { rotate: '0deg' }], { duration: 300 });
    await sleep(140); SFX.bonk(); sfxText(T('ゴン！'), 226, 110, 'red'); hold(son, 'hurt', 0); shake(200, 3); stars(son);
    await sleep(700);
    SFX.toss(); sfxText(T('ぽーい'), 260, 70);
    await arc(son, 520, 160, 120, 800, 720);
    await say(T('常連のじいさん'), T('……達者でな。'));
    await blackout(350);

    // 2. 家の前
    await scene('op_house.png', 160);
    son = actor({ sheet: HERO, x: 300, y: -60, s: 0.62 }); hold(son, 'hurt', 0);
    mom = actor({ src: 'op_mom.png', w: 84, h: 104, x: 382, y: 222, s: 0.82, flip: true });
    SFX.fall(); son.inner.animate([{ rotate: '0deg' }, { rotate: '540deg' }], { duration: 500, fill: 'forwards' });
    await move(son, 300, 226, 500, 'ease-in');
    SFX.thud(); shake(250, 4); sfxText(T('ドサッ'), 300, 150); son.inner.animate([{ rotate: '540deg' }, { rotate: '-90deg' }], { duration: 1, fill: 'forwards' });
    await sleep(700);
    await say(MOM, T('いいかい、うちはご先祖さまが勇者の家系なんだよ！'));
    await say(MOM, T('魔王を倒すまで、帰ってくるんじゃないよ！！'));
    hush(); await fadeOut(mom, 250); gone(mom);
    SFX.bang(); shake(350, 5); sfxText(T('バタン！'), 382, 120, 'red');
    await sleep(800);
    son.inner.animate([{ rotate: '-90deg' }, { rotate: '0deg' }], { duration: 300, fill: 'forwards' }); play(son, 'idle');
    await sleep(300);
    await say(SON, T('……マジか。'));
    await blackout(400);

    // 3. 丘の台座
    await scene('op_hill.png', 160);
    var ped = actor({ src: 'op_pedestal.png', w: 92, h: 49, x: 400, y: 226, s: 1, z: 2 });
    var sw = actor({ src: 'op_sword.png', w: 71, h: 88, x: 400, y: 194, s: 0.9, z: 1 });
    sw.el.classList.add('glow');
    SFX.jaan(); sfxText(T('ジャーン♪'), 400, 40, 'gold');
    await say('', T('丘の上。勇者にしか抜けない剣が眠っている。'));
    son = actor({ sheet: HERO, x: 170, y: 226, s: 0.62, z: 3 }); play(son, 'walk');
    await move(son, 355, 226, 1500); play(son, 'idle');
    await say(SON, T('これが、ご先祖さまの剣……？'));
    play(son, 'pull', true); await sleep(300);
    SFX.pop(); sfxText(T('スポッ'), 400, 80); await move(sw, 400, 150, 280, 'ease-out');
    await say(SON, T('お、抜けた。'));
    await move(sw, 372, 190, 250, 'ease-in'); sw.inner.style.rotate = '-25deg'; jiggle(son, 600, 2); hold(son, 'hurt', 2);
    await say(SON, T('……重っ。めんどくさ。'));
    SFX.toss(); sfxText(T('ぽいっ'), 360, 90);
    sw.el.classList.remove('glow');
    await arc(sw, 540, 222, 90, 700, 480);
    SFX.clang(); sfxText(T('カラン…'), 450, 150, 'gray');
    await sleep(500);
    face(son, true); play(son, 'walk'); await move(son, 150, 226, 1400); gone(son);

    // 4. 捨てられた剣
    await sleep(300);
    gone(sw); var sad = actor({ src: 'op_sadsword.png', w: 79, h: 96, x: 520, y: 228, s: 0.8 });
    world.animate([{ translate: (-160) + 'px 0' }, { translate: (-290) + 'px 0' }], { duration: 700, easing: 'ease-in-out', fill: 'forwards' });
    await sleep(800);
    SFX.sob(); jiggle(sad, 800, 1);
    await say(SW, T('……ぐすっ。'));
    await say(SW, T('そうだ……あるじの一番好きなものになれば……！'));
    hush(); SFX.magic(); sad.el.classList.add('glow');
    await sad.inner.animate([{ rotate: '0deg', scale: '1 1' }, { rotate: '720deg', scale: '.6 .6' }], { duration: 700, easing: 'ease-in' }).finished;
    flash(500); SFX.bang(); gone(sad); smoke(520, 222, 12, 1600);
    sfxText(T('ボワン！'), 520, 90, 'gold');
    await sleep(700);
    // 生まれたてのスロット台。きょろきょろして、ぴょこっと跳ねる
    var em = actor({ src: 'op_mount_empty.png', w: 320, h: 210, ax: 110, ay: 200, x: 520, y: 228, s: 0.64, z: 2 });
    em.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' });
    await sleep(700);
    face(em, true); await sleep(380); face(em, false); await sleep(380); face(em, true); await sleep(300); face(em, false);
    SFX.pop(); sfxText(T('ぴょこっ'), 520, 96); await arc(em, 520, 228, 18, 260); squash(em);
    SFX.coin(); sfxText(T('チャリーン♪'), 470, 64, 'gold');
    await sleep(700);
    son = actor({ sheet: HERO, x: 330, y: 228, s: 0.62, z: 3 }); play(son, 'walk');
    await move(son, 390, 228, 500);
    play(son, 'idle'); sfxText(T('！？'), 380, 120, 'red'); SFX.pop();
    await sleep(500);
    await say(SON, T('いまの音……スロットだ！！'));
    // 飛び乗る: 鞍の上に着地したら、乗っている絵に替える
    hush(); SFX.dash(); play(son, 'jump'); sfxText(T('とうっ'), 395, 108);
    await arc(son, 504, 170, 80, 520);
    gone(son); gone(em);
    var mt = actor({ sheet: MOUNT, x: 520, y: 228, s: 0.64, z: 3 }); hold(mt, 'idle', 0);
    SFX.thud(); sfxText(T('ドスン！'), 520, 96, 'red'); squash(mt); smoke(520, 238, 6, 700); shake(200, 3);
    await sleep(700);
    play(mt, 'joy');
    SFX.fanfare();
    await say(SON, T('スロットだぁぁ！！ 回し放題だ！'));
    await say(SW, T('（あるじが……よろこんでる……！）'));
    play(mt, 'walk'); await move(mt, 760, 228, 1500);
    await blackout(400);
  }
  async function title() {
    world.innerHTML = ''; world.style.translate = '0 0'; hush();
    var t = document.createElement('div'); t.className = 'optitle'; t.innerHTML = T('<b>スロット剣の勇者</b><small>勇者の剣は、スロットになった。</small>');
    view.appendChild(t); view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'forwards' });
    t.animate([{ transform: 'translateY(-160px)' }, { transform: 'translateY(12px)', offset: .6 }, { transform: 'translateY(-6px)', offset: .8 }, { transform: 'translateY(0)' }], { duration: 800, easing: 'ease-in' });
    SFX.thud(); setTimeout(function () { SFX.fanfare(); }, 500);
    tapEl.classList.add('on'); tapEl.textContent = T('タップで始める');
    await tapOrWait(600000);
  }


  /* ---------- エンディング（魔王を倒したとき） ---------- */
  var DEMON = { src: 'e_demon.png', w: 300, h: 230, ax: 150, ay: 220, a: { idle: [0, 2, 420], hurt: [4, 1, 200] } };
  var OLD = T('常連のじいさん');
  function demonSheet(src) { return Object.assign({}, DEMON, { src: src }); }
  /* 博打小屋に、これまで仲間にした魔王の一族を並べる。空いた台の前に座り、あふれたら手前の通路で見物 */
  function denBuddies(ids, seats) {
    var list = [];
    (ids || []).forEach(function (id, i) {
      var seat = seats[i], a;
      if (seat != null) a = actor({ sheet: demonSheet('e_' + id + '.png'), x: seat, y: 232, s: 0.44, z: 2, flip: true });
      else a = actor({ sheet: demonSheet('e_' + id + '.png'), x: [30, 300, 160, 230, 90][(i - seats.length) % 5], y: 250, s: 0.4, z: 6 });
      hold(a, 'idle', 0); list.push(a);
      timers.push(setInterval(function () { if (!dead && Math.random() < .35) jiggle(a, 300, 1); }, 1400 + i * 230));
    });
    return list;
  }
  async function ending() {
    var MT = Object.assign({}, MOUNT, { src: endInfo.mount || MOUNT.src }), BOSS = endInfo.boss || { src: DEMON.src, name: T('魔王') }, DK = BOSS.name, BS = demonSheet(BOSS.src);
    // 1. 魔王城。倒れた魔王を、スロットに誘う
    await scene('bg_far_castle.png', 200);
    var dm = actor({ sheet: BS, x: 450, y: 226, s: 0.62, z: 2 }); hold(dm, 'hurt', 0);
    var mt = actor({ sheet: MT, x: 300, y: 228, s: 0.64, z: 3 });
    shake(400, 5); SFX.bang(); flash(300, '#fff');
    await say(DK, T('ば、ばかな……。座ったままの男に……この我が……！'));
    dm.inner.animate([{ translate: '0 0' }, { translate: '0 10px' }], { duration: 500, fill: 'forwards' }); SFX.thud(); smoke(450, 230, 5, 700);
    sfxText(T('ガクッ'), 450, 110, 'gray');
    await sleep(800);
    await say(SON, T('……なあ。あんたも回してみる？'));
    await say(DK, T('……は？ なんだ、その機械は。'));
    await say(SON, T('スロット。楽しいぞ。'));
    move(mt, 360, 228, 600); await sleep(700);
    SFX.lever(); await sleep(200); SFX.spin(); jiggle(mt, 700, 1.5); sfxText(T('ガラガラ…'), 360, 80);
    await sleep(900); SFX.fanfare(); flash(200, '#ffe08a'); sfxText(T('7・7・7！'), 400, 70, 'gold');
    play(mt, 'joy'); await sleep(900);
    hold(dm, 'idle', 0); dm.inner.animate([{ translate: '0 10px' }, { translate: '0 0' }], { duration: 300, fill: 'forwards' });
    jiggle(dm, 600, 2);
    await say(DK, T('な……なんだ、この胸の高鳴りは……！'));
    await say(DK, T('もう1回……。もう1回だけ、回させろ……！'));
    await say(SON, T('だろ？'));
    await say(SW, T('（あるじ……せかいを……すくった……？）'));
    await blackout(500);

    // 2. 家の前。母が待っている。後ろに大きいのがいる
    await scene('op_house.png', 160);
    var mom = actor({ src: 'op_mom.png', w: 84, h: 104, x: 400, y: 222, s: 0.82, flip: true });
    mt = actor({ sheet: MT, x: 60, y: 228, s: 0.64, z: 3 }); play(mt, 'walk');
    dm = actor({ sheet: BS, x: -60, y: 226, s: 0.6, z: 2, flip: true }); hold(dm, 'idle', 0);
    await say('', T('その日、街に勇者が帰ってきた。台に座ったまま。'));
    move(dm, 235, 226, 1400); await move(mt, 300, 228, 1400); play(mt, 'idle');
    jiggle(mom, 400, 2);
    await say(MOM, T('おかえり！ {boss}を倒したんだってね！ さすがは勇者の家系だよ！', { boss: DK }));
    await sleep(300); sfxText(T('！？'), 400, 120, 'red'); jiggle(mom, 500, 3);
    await say(MOM, T('……その後ろのは、誰だい？'));
    await say(DK, T('お、お邪魔します……。'));
    await say(SON, T('スロット仲間。'));
    await sleep(500);
    await say(MOM, T('……で。仕事は見つかったのかい？'));
    await say(SON, T('ちょっと博打小屋に行ってくる！'));
    await say(DK, T('我も行く！'));
    face(mt, true); play(mt, 'walk'); face(dm, false); SFX.dash(); sfxText(T('ピューッ'), 230, 130);
    var run = Promise.all([move(mt, -100, 228, 700, 'ease-in'), move(dm, -120, 226, 800, 'ease-in')]);
    await sleep(500);
    SFX.bang(); shake(350, 5); sfxText(T('こらーーっ！！'), 400, 90, 'red'); jiggle(mom, 600, 3);
    await say(MOM, T('こらーーっ！！ この、ぐうたらどもーーっ！'));
    await run;
    await blackout(500);

    // 3. 博打小屋。魔王も並んで回す
    await scene('op_hut.png', 60);
    var M = [110, 195, 280, 365], slots = M.map(function (x) { return actor({ src: 'op_oldslot.png', w: 90, h: 100, x: x, y: 214, s: 0.85, z: 1 }); });
    var old = actor({ src: 'op_oldman.png', w: 69, h: 88, x: 352, y: 228, s: 0.8, z: 2, flip: true });
    var prev = endInfo.buddies || [];
    if (!prev.length) actor({ src: 'op_merchant.png', w: 70, h: 90, x: 112, y: 228, s: 0.8, z: 2 });
    denBuddies(prev, [110]);
    dm = actor({ sheet: BS, x: -60, y: 236, s: 0.5, z: 3, flip: true }); hold(dm, 'idle', 0);
    mt = actor({ sheet: MT, x: -40, y: 236, s: 0.58, z: 4 }); play(mt, 'walk');
    move(dm, 268, 236, 1500); await move(mt, 190, 236, 1300); play(mt, 'idle');
    await say(OLD, prev.length ? T('おう、ぼうず。……また身内を連れてきたのか。') : T('おう、ぼうず。生きて帰ったか。……でかいのを連れてきたな。'));
    if (prev.length) await say(DK, BOSS.hi || T('身内がハマっていると聞いて、来てやったのだ。'));
    if (BOSS.src === 'e_demon4.png' && prev.indexOf('demon') >= 0) { SFX.bang(); sfxText(T('ギクッ'), 110, 120, 'red'); await say(T('魔王'), T('ひっ……！ よ、嫁……！')); }
    await say(DK, T('席はここでよいか？'));
    var rl = reels(slots[2], ['coin', 'sword', 'potion']);
    SFX.lever(); rl.spin(); SFX.spin(); jiggle(slots[2], 500, 1);
    await sleep(700); rl.stop(0, 'seven'); SFX.stop();
    await sleep(400); rl.stop(1, 'seven'); SFX.stop(); SFX.reach(); sfxText(T('リーチ！'), 280, 96, 'gold'); jiggle(dm, 800, 2);
    await sleep(1300); rl.stop(2, 'curse'); SFX.stop();
    await sleep(300); SFX.lose(); sfxText(T('ハズレ'), 280, 100, 'gray');
    await say(DK, T('ぐぬぬ……。あと1回……あと1回だけ……！'));
    await say(SON, T('わかる。'));
    jiggle(old, 500, 1); SFX.laugh(); sfxText(T('カッカッカ！'), 352, 120);
    await say(OLD, T('……似たもん同士だな。'));
    if (endInfo.trueEnd) {
      SFX.spin(); sfxText(T('ガヤガヤ'), 200, 70);
      await say(T('魔王のおじ'), T('おい、そこはワシの台だぞ！'));
      await say(T('魔王の妹'), T('やだ！ わたしが先に座ったもん！'));
      await say(T('魔王の弟'), T('兄貴、コイン貸して。'));
      SFX.bang(); shake(300, 3);
      await say(OLD, T('……店がもたねぇ。'));
      await blackout(700);
      return trueEnding();
    }
    play(mt, 'joy'); SFX.coin(); sfxText(T('チャリーン♪'), 190, 90, 'gold');
    await say(SW, T('（あるじが……たのしそう……。それなら、いい）'));
    await blackout(700);
  }
  /* 真エンディング: 一族6人がそろうと流れる。母の一声で魔王城がカジノになり、ぐうたら息子に初めての仕事ができる */
  var CLAN6 = ['demon', 'demon1', 'demon2', 'demon3', 'demon4', 'demon5'];
  function pan(fromX, toX, ms) { return world.animate([{ translate: (-fromX) + 'px 0' }, { translate: (-toX) + 'px 0' }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }).finished; }
  async function trueEnding() {
    var MT = Object.assign({}, MOUNT, { src: endInfo.mount || MOUNT.src }), DK = T('魔王');
    // 家の前。一族そろって正座
    await scene('op_house.png', 160);
    var mom = actor({ src: 'op_mom.png', w: 84, h: 104, x: 430, y: 222, s: 0.82, flip: true, z: 5 });
    var mt = actor({ sheet: MT, x: 360, y: 228, s: 0.6, z: 4 });
    var clan = CLAN6.map(function (id, i) { var a = actor({ sheet: demonSheet('e_' + id + '.png'), x: 175 + i * 31, y: 230 + (i % 2) * 6, s: 0.46, z: 2 + (i % 2) }); hold(a, 'idle', 0); return a; });
    SFX.bang(); shake(500, 6); jiggle(mom, 700, 4); sfxText(T('ドンッ！！'), 430, 90, 'red');
    await say(MOM, T('あんたたち全員、そこに座りな！！'));
    clan.concat([mt]).forEach(function (a) { a.inner.animate([{ translate: '0 0' }, { translate: '0 8px' }], { duration: 250, fill: 'forwards' }); });
    SFX.thud(); sfxText(T('（全員、正座）'), 260, 120, 'gray');
    await sleep(700);
    await say(MOM, T('毎日毎日、博打、博打……。いい大人が、そろいもそろって！'));
    await say(DK, T('め、面目ない……。'));
    await say(T('魔王の嫁'), T('……あなたのせいよ。'));
    await say(T('大魔王'), T('ふぉっふぉっ。わしは楽しいがのう。'));
    jiggle(mom, 500, 2); await sleep(400);
    await say(MOM, T('……そんなに好きなら。'));
    SFX.jaan(); flash(250, '#ffe08a'); sfxText(T('ピコーン！'), 430, 80, 'gold');
    await say(MOM, T('自分たちで、店をやりな！！'));
    clan.forEach(function (a, i) { setTimeout(function () { jiggle(a, 400, 2); }, i * 80); });
    await say(DK, T('……店？'));
    await blackout(600);

    // 魔王城、カジノになる
    await scene('op_casino_out.png', 40);
    SFX.fanfare(); pan(40, 200, 2600);
    for (var i = 0; i < 6; i++) setTimeout(function () { SFX.coin(); }, 400 + i * 300);
    await say('', T('こうして魔王城は、カジノになった。'));
    await say('', T('名前は「スロット剣の城」。'));
    await blackout(600);

    // カジノの中。一族総出で働く
    await scene('op_casino_in.png', 0);
    var spots = [[60, T('支配人'), 0], [150, T('ディーラー'), 1], [235, T('看板娘'), 2], [330, T('用心棒'), 3], [470, T('経理'), 4], [560, T('入口の飾り'), 5]];
    var staff = spots.map(function (p) { var a = actor({ sheet: demonSheet('e_' + CLAN6[p[2]] + '.png'), x: p[0], y: 232, s: 0.5, z: 2, flip: p[2] > 3 }); hold(a, 'idle', 0); return a; });
    mom = actor({ src: 'op_mom.png', w: 84, h: 104, x: 632, y: 214, s: 0.8, flip: true, z: 3 });
    var tags = [];
    function tag(i) { var p = spots[i]; sfxText(p[1], p[0], 120, 'gold'); jiggle(staff[i], 400, 2); SFX.blip(); }
    tag(0); await say(DK, T('いらっしゃいませぇ！ 本日も、7が出まくりですぞ！'));
    tag(1); await sleep(500); tag(2); await say(T('魔王の妹'), T('いらっしゃーい♪ 当たったら、わたしにもちょうだい！'));
    tag(3); await sleep(400);
    await pan(0, 400, 2600);
    tag(4); await say(T('魔王の嫁'), T('……売上は、1枚残らず数えておきますわ。'));
    tag(5); await say(T('大魔王'), T('………………（ずっと、ここに立っておる）'));
    jiggle(mom, 400, 2); sfxText(T('オーナー'), 632, 100, 'gold');
    await say(MOM, T('ほら、どんどん稼ぎな！'));
    await pan(400, 160, 1800);

    // 主人公、初めての仕事
    mt = actor({ sheet: MT, x: 340, y: 236, s: 0.68, z: 6 }); play(mt, 'walk');
    mt.inner.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'forwards' });
    await move(mt, 400, 236, 900); play(mt, 'idle');
    await say(SON, T('……で、オレは何をすればいいの？'));
    await say(MOM, T('あんたは、そこで台に座ってりゃいいんだよ。'));
    await say(MOM, T('「勇者の剣が化けたスロット台」。うちの目玉さ。'));
    SFX.jaan(); flash(300, '#ffe08a'); sfxText(T('目玉台'), 400, 70, 'gold'); jiggle(mt, 600, 2);
    for (var k = 0; k < 8; k++) setTimeout(function () { SFX.coin(); }, k * 140);
    await sleep(800);
    await say(SON, T('……座ってるだけで、いいのか。'));
    await say(SON, T('……仕事、見つかった。'));
    play(mt, 'joy');
    await say(SW, T('（あるじが……はたらいた……！）'));
    await say(SW, T('（……すわってる、だけだけど）'));
    await blackout(900);
  }
  var endInfo = {}, opOpts = {};
  async function endCard() {
    world.innerHTML = ''; world.style.translate = '0 0'; hush();
    var t = document.createElement('div'); t.className = 'optitle';
    t.innerHTML = '<b>' + (endInfo.trueEnd ? T('真・おしまい') : T('おしまい')) + '</b><small>' + (endInfo.line || '') + '</small>';
    view.appendChild(t); view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, fill: 'forwards' });
    SFX.fanfare();
    tapEl.classList.add('on'); tapEl.textContent = T('タップで進む');
    await tapOrWait(600000);
  }

  /* ---------- 入口 ---------- */
  var IMG = {};
  function load(srcs) { return Promise.all(srcs.map(function (s) { return new Promise(function (ok) { var im = new Image(); im.onload = function () { IMG[s] = im; ok(); }; im.onerror = ok; im.src = s; }); })); }
  function finish() {
    dead = true; timers.forEach(clearTimeout); timers = []; waiting = null; typing = null;
    root.classList.remove('on'); root.innerHTML = '';
    if (done) { var d = done; done = null; d(); }
  }
  function build() {
    root.innerHTML = '<div class="opview" id="opview"><div class="opscale"><div class="opworld" id="opworld"></div></div></div>' +
      T('<div class="opbox" id="opbox"><b id="opname"></b><p id="optext"></p></div><p class="optap" id="optap">▼ タップで進む</p>') +
      T('<button type="button" class="opskip" id="opskip">スキップ ▶▶</button>');
    view = root.querySelector('#opview'); world = root.querySelector('#opworld'); box = root.querySelector('#opbox');
    nameEl = root.querySelector('#opname'); textEl = root.querySelector('#optext'); tapEl = root.querySelector('#optap'); skipBtn = root.querySelector('#opskip');
    var fit = function () { var k = Math.min(root.clientWidth, 520) / VW; view.style.width = VW * k + 'px'; view.style.height = VH * k + 'px'; view.firstChild.style.scale = k; };
    fit(); window.addEventListener('resize', fit);
    skipBtn.addEventListener('click', function (e) { e.stopPropagation(); finish(); });
    root.addEventListener('click', function () { if (typing) { typing(); typing = null; return; } if (waiting) waiting(); });
  }
  window.OP = {
    ending: function (info, onDone) {
      endInfo = info || {};
      root = document.getElementById('op'); done = onDone; dead = false; root.classList.add('on');
      try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (x) { ac = null; }
      build();
      load([MOUNT.src, endInfo.mount || MOUNT.src, DEMON.src, 'bg_far_castle.png', 'op_house.png', 'op_hut.png', 'op_mom.png', 'op_oldslot.png', 'op_oldman.png', 'op_merchant.png', 'icons.png'].concat(endInfo.trueEnd ? ['op_casino_out.png', 'op_casino_in.png'].concat(CLAN6.map(function (id) { return 'e_' + id + '.png'; })) : []).concat([(endInfo.boss || {}).src || DEMON.src]).concat((endInfo.buddies || []).map(function (id) { return 'e_' + id + '.png'; })))
        .then(ending).then(endCard).then(finish, function (err) { if (err !== 'skip') { console.error(err); finish(); } });
    },
    play: function (onDone, opts) {
      opOpts = opts || {};
      root = document.getElementById('op'); done = onDone; dead = false; root.classList.add('on');
      root.innerHTML = T('<div class="opstart"><b>スロット剣の勇者</b><button type="button" class="go" id="opgo">▶ はじめる</button></div>');
      root.querySelector('#opgo').addEventListener('click', function (e) {
        e.stopPropagation();
        try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (x) { ac = null; }
        build();
        load([HERO.src, MOUNT.src, 'op_hut.png', 'op_house.png', 'op_hill.png', 'op_mom.png', 'op_oldslot.png', 'op_pedestal.png', 'op_sword.png', 'op_sadsword.png', 'op_mount_empty.png', 'op_oldman.png', 'op_merchant.png', 'op_hood.png', 'op_barmaid.png', 'icons.png'].concat((opOpts.buddies || []).map(function (id) { return 'e_' + id + '.png'; })))
          .then(story).then(title).then(finish, function (err) { if (err !== 'skip') { console.error(err); finish(); } });
      });
    }
  };
})();
