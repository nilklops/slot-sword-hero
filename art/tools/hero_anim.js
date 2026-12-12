// 主人公の全動作: Codexのポーズ絵（腕なしの体）をドット化し、腕とスロットを骨で重ねる
const { P, mixed, mixedFrom, sorted } = require('./hero_base.js');
const REF = '/home/peko/Nilklops/slot-battle/art/ref/', OUT = '/home/peko/Nilklops/slot-battle/art/preview/';
const DEBUG = process.argv.includes('--debug');

// 1) シートを空白の列で切り分ける。縦位置（地面からの高さ）は残す
function split(file) {
  const sh = P.removeBg(P.load(REF + file), { tol: 40, erode: 1 });
  const has = new Uint8Array(sh.w);
  for (let x = 0; x < sh.w; x++) for (let y = 0; y < sh.h; y++) if (sh.px[y * sh.w + x] >>> 24) { has[x] = 1; break; }
  const figs = []; let st = -1;
  for (let x = 0; x <= sh.w; x++) { const on = x < sh.w && has[x]; if (on && st < 0) st = x; if (!on && st >= 0) { if (x - st > 60) figs.push(P.crop(sh, st, 0, x - st, sh.h)); st = -1; } }
  return figs.map((f) => { let T = f.h, B = 0; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.px[y * f.w + x] >>> 24) { if (y < T) T = y; if (y > B) B = y; }
    const c = P.crop(f, 0, T, f.w, B - T + 1);
    // 脚の間に閉じ込められた白い背景を消す
    for (let y = Math.floor(c.h * 0.62); y < c.h; y++) for (let x = 0; x < c.w; x++) { const p = c.px[y * c.w + x]; if (!(p >>> 24)) continue; const [r, g, b] = P.unpack(p); if (r > 215 && g > 215 && b > 215) c.px[y * c.w + x] = 0; }
    return { buf: c, bottom: B }; });
}
function headW(b) { let m = 0; for (let y = 0; y < Math.floor(b.h * 0.42); y++) { let L = -1, R = -1; for (let x = 0; x < b.w; x++) if (b.px[y * b.w + x] >>> 24) { if (L < 0) L = x; R = x; } if (R - L > m) m = R - L; } return m; }

// 2) 肩の位置: 袖の星形の破れ（赤に囲まれた明るい色）を目印にする
function star(b) {                                                // 縮める前の元絵で探す
  const red = (p) => { if (!(p >>> 24)) return false; const [r, g] = P.unpack(p); return r > 105 && g < 85 && r > 1.7 * g; };
  const lum = (p) => { const [r, g, bl] = P.unpack(p); return 0.3 * r + 0.59 * g + 0.11 * bl; };
  let sx = 0, sy = 0, n = 0; const R = 16, y0 = Math.floor(b.h * 0.3), y1 = Math.floor(b.h * 0.75);
  for (let y = y0; y < y1; y += 2) for (let x = R; x < b.w - R; x += 2) { const p = b.px[y * b.w + x]; if (!(p >>> 24) || lum(p) < 185) continue;
    let c = 0, t = 0; for (let dy = -R; dy <= R; dy += 4) for (let dx = -R; dx <= R; dx += 4) { t++; if (red(b.px[(y + dy) * b.w + x + dx])) c++; }
    if (c >= t * 0.45) { sx += x; sy += y; n++; } }
  return n > 8 ? { x: sx / n, y: sy / n, n } : null;
}
const walk = split('hero_walk_sheet.png'), jump = split('hero_jump_sheet.png'), atk = split('hero_attack_sheet.png');
const F0 = 138 / 659, hw0 = headW(walk[1].buf);                    // 歩きの縮尺を基準に、頭の幅で他のシートをそろえる
const fJ = F0 * hw0 / headW(jump[0].buf), fA = F0 * hw0 / headW(atk[2].buf);
function px(fig, f, ground) { const b = mixedFrom(fig.buf, Math.round(fig.buf.h * f)).plain; const st = star(fig.buf); const k = b.h / fig.buf.h; return { b, lift: Math.round((ground - fig.bottom) * f), star: st && { x: Math.round(st.x * k), y: Math.round(st.y * k), n: st.n } }; }
const gW = Math.max(...walk.map((x) => x.bottom)), gJ = Math.max(...jump.map((x) => x.bottom)), gA = Math.max(...atk.map((x) => x.bottom));
const POSE = {
  w1: px(walk[0], F0, walk[0].bottom), w2: px(walk[1], F0, walk[1].bottom), w3: px(walk[2], F0, walk[2].bottom), w4: px(walk[3], F0, walk[3].bottom),
  idle: px(jump[0], fJ, gJ), crouch: px(jump[1], fJ, gJ), rise: px(jump[2], fJ, gJ), top: px(jump[3], fJ, gJ), land: px(jump[4], fJ, gJ),
  wind: px(atk[0], fA, atk[0].bottom), lunge: px(atk[1], fA, atk[1].bottom), recov: px(atk[2], fA, atk[2].bottom), hit: px(atk[3], fA, atk[3].bottom), stag: px(atk[4], fA, atk[4].bottom),
};

function feetX(b) { let L = b.w, R = 0; for (let y = b.h - 5; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.px[y * b.w + x] >>> 24) { if (x < L) L = x; if (x > R) R = x; } return Math.round((L + R) / 2); }
for (const k in POSE) { POSE[k].feet = feetX(POSE[k].b); }

// 3) 手前の腕とスロット（最初のドット絵から抜き出して骨を入れる）
const full = mixed(128).plain;
function inside(poly, x, y) { let in_ = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in_ = !in_; } return in_; }
const ARM = [[16, 66], [28, 66], [28, 91], [16, 91]], SLOT = [[12, 86], [34, 83], [52, 85], [52, 114], [12, 114]];
const front = new P.Buf(full.w, full.h);
for (let y = 0; y < full.h; y++) for (let x = 0; x < full.w; x++) if (inside(ARM, x + 0.5, y + 0.5) || inside(SLOT, x + 0.5, y + 0.5)) front.px[y * full.w + x] = full.px[y * full.w + x];
const ALL = [[-2, -2], [70, -2], [70, 132], [-2, 132]];
const rig = new P.Rig(front).bone('body', null, 24, 100, 24, 58).bone('arm', 'body', 21, 64, 22, 90).bone('slot', 'arm', 24, 90, 30, 110)
  .bind({ joint: 1, paint: { slot: ALL, arm: [[16, 64], [28, 64], [28, 88], [16, 88]] } });
const SHOULDER = { x: 21, y: 65 };                                   // 腕の付け根（骨の座標）
const STAR2SH = { x: +(process.env.SX ?? 3), y: +(process.env.SY ?? 9) };   // 星の中心 → 肩の付け根

// 4) 1コマを組み立てる
const W = 190, H = 216, GROUND = 204, CX = 84;
function frame(key, o = {}) {
  const p = POSE[key], b = p.b, buf = new P.Buf(W, H);
  const bx = CX - p.feet + (o.dx || 0), by = GROUND - b.h - p.lift + (o.dy || 0);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = b.px[y * b.w + x]; if (!(c >>> 24)) continue;
    const yy = (o.breathe && y < b.h * 0.62) ? y + 1 : y; buf.pset(bx + x, by + yy, c); }
  if (p.star && !o.noArm) rig.draw(buf, bx + p.star.x + STAR2SH.x - SHOULDER.x, by + p.star.y + STAR2SH.y - SHOULDER.y + (o.breathe ? 1 : 0), { arm: o.arm || 0, slot: o.slot || 0 });
  if (DEBUG && p.star) buf.rect(bx + p.star.x - 1, by + p.star.y - 1, 3, 3, [0, 255, 0]);
  const s = P.selout(buf, sorted[1], sorted[0]), out = new P.Buf(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out.px[y * W + x] = s.px[(y + 1) * s.w + x + 1];
  return out;
}
const ANIM = {
  idle: [['idle', {}], ['idle', { arm: 0.04 }], ['idle', { breathe: 1, arm: 0.06 }], ['idle', { breathe: 1, arm: 0.03 }]],
  walk: [['w1', { arm: 0.22 }], ['w2', {}], ['w3', { arm: -0.22 }], ['w4', {}]],
  attack: [['wind', { arm: 0.75, dx: -4 }], ['wind', { arm: 1.0, slot: 0.2, dx: -6 }], ['lunge', { arm: -1.3, slot: -0.3, dx: 10 }], ['lunge', { arm: -1.15, slot: -0.2, dx: 11 }], ['recov', { arm: -0.45, dx: 4 }], ['idle', {}]],
  jump: [['crouch', { arm: -0.85, slot: 0.3 }], ['rise', { arm: -0.5 }], ['top', { arm: -0.9, slot: -0.2 }], ['rise', { arm: -0.2, dy: 6 }], ['land', { arm: -0.85, slot: 0.3 }], ['idle', {}]],
  hurt: [['hit', { arm: -0.6, dx: -6 }], ['stag', { arm: -0.25, dx: -9 }], ['idle', { dx: -3 }]],
};
function onGround(fr) { const b = new P.Buf(W, H); b.rect(0, 0, W, H, [28, 25, 38]); b.rect(0, GROUND + 1, W, H, [42, 38, 54]); for (let i = 0; i < fr.px.length; i++) if (fr.px[i] >>> 24) b.px[i] = fr.px[i]; return b; }
const all = {}, rows = [];
for (const name in ANIM) { all[name] = ANIM[name].map(([k, o]) => frame(k, o)); all[name].forEach((f, i) => rows.push({ buf: onGround(f).scaled(2), label: name + ' ' + (i + 1) })); }
P.save(P.sheet(rows, { cols: 6 }), OUT + 'hero_all.png');
const rep = (a, n) => [].concat(...Array(n).fill(a));
const seq = [].concat(rep(all.idle, 2), rep(all.walk, 3), all.idle, all.attack, all.idle, all.jump, all.idle, all.hurt, all.idle).map(onGround);
require('fs').writeFileSync(OUT + 'hero_all.gif', Buffer.from(P.gif(seq, { delay: 130, scale: 3, loop: 0 })));
// ゲーム用: 透明背景のコマを横一列に並べた画像と、その内訳
const order = Object.keys(all), flat = [].concat(...order.map((k) => all[k])), strip = new P.Buf(W * flat.length, H);
flat.forEach((f, i) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) strip.px[y * strip.w + i * W + x] = f.px[y * W + x]; });
P.save(strip, '/home/peko/Nilklops/slot-battle/art/out/hero.png');
let at = 0; const meta = { w: W, h: H, ground: GROUND, cx: CX, anims: {} }; order.forEach((k) => { meta.anims[k] = { from: at, n: all[k].length }; at += all[k].length; });
require('fs').writeFileSync('/home/peko/Nilklops/slot-battle/art/out/hero.json', JSON.stringify(meta));
console.log('scale', F0.toFixed(4), fJ.toFixed(4), fA.toFixed(4), 'figs', walk.length, jump.length, atk.length);
for (const k in POSE) console.log(k, POSE[k].b.w + 'x' + POSE[k].b.h, 'lift', POSE[k].lift, 'star', JSON.stringify(POSE[k].star), 'feet', POSE[k].feet);
