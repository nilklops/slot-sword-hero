// 歩き: Codexが描いた4ポーズ（腕なしの全身）をドット化し、手前に腕とスロットを重ねる
const ART = require('path').resolve(__dirname, '..');   // art/ フォルダ（どこに置いても動くように）
const { P, mixed, mixedFrom, sorted } = require('./hero_base.js');
const OUT = ART + '/preview/';
const sheet = P.removeBg(P.load(ART + '/ref/hero_walk_sheet.png'), { tol: 40, erode: 1 });

// 1) 横に並んだ4体を、空白の列で切り分ける
const colHas = new Uint8Array(sheet.w);
for (let x = 0; x < sheet.w; x++) for (let y = 0; y < sheet.h; y++) if (sheet.px[y * sheet.w + x] >>> 24) { colHas[x] = 1; break; }
const spans = []; let st = -1;
for (let x = 0; x <= sheet.w; x++) { const on = x < sheet.w && colHas[x]; if (on && st < 0) st = x; if (!on && st >= 0) { if (x - st > 60) spans.push([st, x]); st = -1; } }
const cuts = spans.map(([a, b]) => P.trim(P.crop(sheet, a, 0, b - a, sheet.h), 0));
console.log('figures', cuts.length, cuts.map((c) => c.w + 'x' + c.h).join(' '));

// 2) 頭の大きさを元の128ドット版にそろえる縮尺で、全コマ同じ倍率・同じ色表でドット化
function headBox(b) { let L = b.w, T = b.h, B = 0; const lim = Math.floor(b.h * 0.42);
  for (let y = 0; y < lim; y++) for (let x = 0; x < b.w; x++) if (b.px[y * b.w + x] >>> 24) { if (x < L) L = x; if (y < T) T = y; }
  return { L, T }; }
const full = mixed(128).plain, h0 = headBox(full);
const tallest = Math.max(...cuts.map((c) => c.h));
const TARGET = 138, f = TARGET / tallest;
const bodies = cuts.map((c) => mixedFrom(c, Math.round(c.h * f)).plain);

// 3) 手前の腕とスロット（元のドット絵から抜き出して骨を入れる）
function inside(poly, x, y) { let in_ = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in_ = !in_; } return in_; }
const ARM = [[16, 66], [28, 66], [28, 91], [16, 91]], SLOT = [[12, 86], [34, 83], [52, 85], [52, 114], [12, 114]];
const front = new P.Buf(full.w, full.h);
for (let y = 0; y < full.h; y++) for (let x = 0; x < full.w; x++) if (inside(ARM, x + 0.5, y + 0.5) || inside(SLOT, x + 0.5, y + 0.5)) front.px[y * full.w + x] = full.px[y * full.w + x];
const ALL = [[-2, -2], [70, -2], [70, 132], [-2, 132]];
const rigFront = new P.Rig(front).bone('body', null, 24, 100, 24, 58).bone('arm', 'body', 21, 64, 22, 90).bone('slot', 'arm', 24, 90, 30, 110)
  .bind({ joint: 1, paint: { slot: ALL, arm: [[16, 64], [28, 64], [28, 88], [16, 88]] } });

// 4) 組み立て: 足元を地面にそろえ、頭の左端で横位置をそろえる
const W = 170, H = 196, GROUND = 184, X0 = 52;
const AX = +(process.argv[2] ?? 0), AY = +(process.argv[3] ?? 0);   // 腕の付け根の微調整
const armSwing = [0.22, 0, -0.22, 0];
function frame(i, withArm = true) {
  const b = bodies[i], hb = headBox(b), buf = new P.Buf(W, H);
  const bx = X0 - hb.L, by = GROUND - b.h;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = b.px[y * b.w + x]; if (c >>> 24) buf.pset(bx + x, by + y, c); }
  if (withArm) rigFront.draw(buf, X0 - h0.L + AX, by + hb.T - h0.T + AY, { arm: armSwing[i] });
  const o = P.selout(buf, sorted[1], sorted[0]), out = new P.Buf(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out.px[y * W + x] = o.px[(y + 1) * o.w + x + 1];
  return out;
}
function onGround(fr) { const b = new P.Buf(W, H); b.rect(0, 0, W, H, [28, 25, 38]); b.rect(0, GROUND + 1, W, H, [42, 38, 54]); for (let i = 0; i < fr.px.length; i++) if (fr.px[i] >>> 24) b.px[i] = fr.px[i]; return b; }
const frames = [0, 1, 2, 3].map((i) => frame(i));
P.save(P.sheet([0, 1, 2, 3].map((i) => ({ buf: onGround(frames[i]).scaled(2), label: 'walk ' + (i + 1) })), { cols: 4 }), OUT + 'hero_walk.png');
const seq = []; for (let k = 0; k < 4; k++) frames.forEach((fr) => seq.push(onGround(fr)));
require('fs').writeFileSync(OUT + 'hero_walk.gif', Buffer.from(P.gif(seq, { delay: 150, scale: 3, loop: 0 })));
console.log('sizes', bodies.map((b) => b.w + 'x' + b.h).join(' '), 'head0', h0, 'heads', bodies.map((b) => JSON.stringify(headBox(b))).join(' '));
