// 主人公を2枚重ねで動かす: 奥=体（頭・胴・脚）、手前=腕とスロット。関節の位置は目盛り画像から読んだ
const ART = require('path').resolve(__dirname, '..');   // art/ フォルダ（どこに置いても動くように）
const { P, cut, mixed, mixedFrom, loadCut, sorted } = require('./hero_base.js');
const OUT = ART + '/preview/';
const full = mixed(128).plain;

// 奥側の体。脚の間に残った白い背景を先に消す
const bodyCut = loadCut(ART + '/ref/hero_body.png');
for (let y = Math.floor(bodyCut.h * 0.6); y < bodyCut.h; y++) for (let x = 0; x < bodyCut.w; x++) {
  const c = bodyCut.px[y * bodyCut.w + x]; if (!(c >>> 24)) continue;
  const [r, g, b] = P.unpack(c); if (r > 200 && g > 200 && b > 200) bodyCut.px[y * bodyCut.w + x] = 0;
}
const body = mixedFrom(bodyCut, Math.round(bodyCut.h * 128 / cut.h)).plain;

// 手前側: 元のドット絵から腕とスロットの範囲だけ抜き出す
function inside(poly, x, y) { let in_ = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in_ = !in_; } return in_; }
const ARM = [[16, 66], [28, 66], [28, 91], [16, 91]], SLOT = [[12, 86], [34, 83], [52, 85], [52, 114], [12, 114]];
const front = new P.Buf(full.w, full.h);
for (let y = 0; y < full.h; y++) for (let x = 0; x < full.w; x++) if (inside(ARM, x + 0.5, y + 0.5) || inside(SLOT, x + 0.5, y + 0.5)) front.px[y * full.w + x] = full.px[y * full.w + x];

function bones(sprite) {
  return new P.Rig(sprite)
    .bone('body', null, 24, 100, 24, 58)
    .bone('head', 'body', 26, 55, 30, 6)
    .bone('arm', 'body', 21, 64, 22, 90)
    .bone('slot', 'arm', 24, 90, 30, 110)
    .bone('legB', 'body', 14, 99, 13, 126)
    .bone('legF', 'body', 33, 99, 36, 126);
}
const ALL = [[-2, -2], [70, -2], [70, 132], [-2, 132]];
const rigBody = bones(body).bind({ joint: 2, paint: {
  body: ALL,
  head: [[0, 0], [66, 0], [66, 50], [44, 54], [30, 58], [14, 54], [0, 54]],
  legB: [[0, 101], [24, 101], [24, 130], [0, 130]],
  legF: [[24, 101], [58, 101], [58, 130], [24, 130]],
} });
const rigFront = bones(front).bind({ joint: 1, paint: { slot: ALL, arm: [[16, 64], [28, 64], [28, 88], [16, 88]] } });

const W = 150, H = 176, OX = 44, OY = 40, GROUND = OY + 128, S = Math.sin, PI = Math.PI;
function frame(pose) {
  const b = new P.Buf(W, H);
  rigBody.draw(b, OX, OY, pose);
  rigFront.draw(b, OX, OY, pose);
  const o = P.selout(b, sorted[1], sorted[0]);        // 外周の輪郭は骨のあと。1ドット右下にずれる
  const out = new P.Buf(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out.px[y * W + x] = o.px[(y + 1) * o.w + x + 1];
  return out;
}
// 脚は短いので、回すと根元が割れて見える。回さずに「前後にずらす・持ち上げる」で歩かせる
function leg(dx, dy, a) { return { a: a || 0, dx: Math.round(dx), dy: Math.round(dy) }; }
const anims = {
  idle: [0, 1, 2, 3].map((i) => { const v = S(i / 4 * 2 * PI); return { body: { a: 0, dy: Math.round(v) }, head: 0.02 * v, arm: 0.05 * v, legF: leg(0, -Math.round(v)), legB: leg(0, -Math.round(v)) }; }),
  walk: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const ph = i / 8 * 2 * PI, bob = -Math.round(Math.abs(Math.cos(ph)) * 2); return {
    body: { a: 0.03, dy: bob }, head: 0.025 * S(ph * 2), arm: -0.18 * S(ph),
    legF: leg(6 * S(ph), -bob - Math.max(0, Math.cos(ph)) * 4, 0.10 * S(ph)),
    legB: leg(-6 * S(ph), -bob - Math.max(0, -Math.cos(ph)) * 4, -0.10 * S(ph)) }; }),
  attack: [
    { body: { a: -0.08, dx: -2 }, arm: 0.45, head: -0.04, legF: leg(2, 0), legB: leg(2, 0) },
    { body: { a: -0.12, dx: -4 }, arm: 0.8, head: -0.07, legF: leg(4, 0), legB: leg(3, 0) },
    { body: { a: 0.10, dx: 6 }, arm: -0.9, head: 0.05, legF: leg(4, 0, -0.06), legB: leg(-9, 0, 0.08) },
    { body: { a: 0.14, dx: 9 }, arm: -1.25, slot: -0.25, head: 0.07, legF: leg(5, 0, -0.08), legB: leg(-13, 0, 0.10) },
    { body: { a: 0.08, dx: 5 }, arm: -0.7, head: 0.04, legF: leg(3, 0), legB: leg(-7, 0, 0.05) },
    { body: { a: 0, dx: 1 }, arm: -0.15, legF: leg(0, 0), legB: leg(-1, 0) },
  ],
  jump: [
    { body: { a: 0.05, dy: 5 }, head: 0.05, arm: 0.2, legF: leg(2, -5), legB: leg(-2, -5) },
    { body: { a: -0.04, dy: -12 }, arm: -0.5, legF: leg(0, 2, 0.05), legB: leg(0, 2, 0.08) },
    { body: { a: -0.02, dy: -26 }, arm: -0.9, head: -0.05, legF: leg(4, -5, -0.12), legB: leg(-3, -3, 0.12) },
    { body: { a: 0.02, dy: -30 }, arm: -1.05, head: -0.03, legF: leg(5, -6, -0.14), legB: leg(-3, -4, 0.10) },
    { body: { a: 0.04, dy: -14 }, arm: -0.6, head: 0.04, legF: leg(2, 1), legB: leg(-1, 2) },
    { body: { a: 0.05, dy: 5 }, head: 0.07, arm: 0.25, legF: leg(2, -5), legB: leg(-2, -5) },
  ],
  hurt: [
    { body: { a: -0.18, dx: -4 }, head: -0.16, arm: 0.45, legF: leg(4, 0), legB: leg(3, 0) },
    { body: { a: -0.26, dx: -7 }, head: -0.24, arm: 0.7, legF: leg(8, 0), legB: leg(5, 0) },
    { body: { a: -0.08, dx: -2 }, head: -0.06, arm: 0.2, legF: leg(2, 0), legB: leg(1, 0) },
  ],
};
function onGround(f) {
  const b = new P.Buf(W, H); b.rect(0, 0, W, H, [28, 25, 38]); b.rect(0, GROUND + 1, W, H, [42, 38, 54]);
  for (let i = 0; i < f.px.length; i++) if (f.px[i] >>> 24) b.px[i] = f.px[i];
  return b;
}
const rows = [], all = {};
for (const name of Object.keys(anims)) {
  all[name] = anims[name].map(frame);
  all[name].forEach((f, i) => rows.push({ buf: onGround(f).scaled(2), label: name + ' ' + (i + 1) }));
}
P.save(P.sheet(rows, { cols: 8 }), OUT + 'hero_frames.png');
const g = P.ruler(rigBody.ownerMap(), 3, { step: 8 }); rigBody.drawBones(g, 0, 0, {}, { scale: 3 });
const g2 = P.ruler(rigFront.ownerMap(), 3, { step: 8 }); rigFront.drawBones(g2, 0, 0, {}, { scale: 3 });
P.save(P.sheet([{ buf: g, label: 'body layer' }, { buf: g2, label: 'front layer' }, rigBody.legend()]), OUT + 'hero_rig.png');
const seq = [].concat(all.idle, all.walk, all.walk, all.walk, all.attack, all.idle, all.jump, all.idle, all.hurt, all.idle).map(onGround);
require('fs').writeFileSync(OUT + 'hero_anim.gif', Buffer.from(P.gif(seq, { delay: 110, scale: 3, loop: 0 })));
console.log('frames', rows.length);
