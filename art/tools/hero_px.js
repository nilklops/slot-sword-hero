// 主人公: 陰影つきの元絵 → 背景除去 → ドット化（ディザリングあり・輪郭つき）。確認用の1枚を書き出す
const P = require(process.argv[2]);
const ref = P.load('/home/peko/Nilklops/slot-battle/art/ref/hero_ref2.png');
const cut = P.trim(P.removeBg(ref, { tol: 40, erode: 1 }), 2);
function lum(c) { return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; }
// 縮小 → 色数を絞ってディザリング → ごみ取り → 縁の掃除 → 外周の輪郭
function px(h, colors) {
  const w = Math.round(cut.w * h / cut.h);
  let b = P.resize(cut, w, h);
  const q = P.quantize(b, colors, { dither: true });
  b = P.smoothEdge(P.cleanup(q.buf, { tol: 20 }));
  const pal = q.palette.map((c) => (typeof c === 'number' ? P.unpack(c) : c)).sort((x, y) => lum(x) - lum(y));
  return { plain: b, out: P.selout(b, pal[1], pal[0]), n: P.colorCount(b).length };
}
// 比較用: 元の大きさで色を絞ってから縮める（線はくっきり、ディザリングなし）
function crisp(h, colors) {
  const w = Math.round(cut.w * h / cut.h);
  const q = P.quantize(cut, colors, { dither: false });
  const b = P.smoothEdge(P.cleanup(P.resize(q.buf, w, h, { mode: true }), { tol: 20 }));
  const pal = q.palette.map((c) => (typeof c === 'number' ? P.unpack(c) : c)).sort((x, y) => lum(x) - lum(y));
  return { out: P.selout(b, pal[1], pal[0]) };
}
// 採用案: 線と暗部はくっきり版から、面の陰影はディザリング版から取る。色表は元絵から取った16色で固定
const base = P.quantize(cut, 16, { dither: false });
const pal16 = base.palette.map((c) => (typeof c === 'number' ? P.unpack(c) : c));
const sorted = pal16.slice().sort((x, y) => lum(x) - lum(y));
function mixed(h) {
  const w = Math.round(cut.w * h / cut.h);
  const C = P.resize(base.buf, w, h, { mode: true });
  const D = P.quantize(P.resize(cut, w, h), 16, { palette: pal16, dither: true }).buf;
  const out = new P.Buf(w, h);
  for (let i = 0; i < out.px.length; i++) {
    const c = C.px[i], d = D.px[i];
    if (!(c >>> 24)) { out.px[i] = 0; continue; }
    out.px[i] = (lum(P.unpack(c)) < 62 || !(d >>> 24)) ? c : d;
  }
  const b = P.smoothEdge(P.cleanup(out, { tol: 20 }));
  return { plain: b, out: P.selout(b, sorted[1], sorted[0]), n: P.colorCount(b).length };
}
const refSmall = P.resize(cut, Math.round(cut.w * 384 / cut.h), 384);
const a = mixed(64), b = mixed(96), c = mixed(128);
P.save(P.sheet([
  { buf: refSmall, label: 'ref' },
  { buf: a.out.scaled(6), label: '64' },
  { buf: b.out.scaled(4), label: '96' },
  { buf: c.out.scaled(3), label: '128' },
  { buf: c.out, label: '128 1x' },
]), '/home/peko/Nilklops/slot-battle/art/preview/hero_sheet.png');
P.save(c.out, '/home/peko/Nilklops/slot-battle/art/preview/hero_128.png');
P.save(c.out.scaled(4), '/home/peko/Nilklops/slot-battle/art/preview/hero_128_x4.png');
console.log('colors', a.n, b.n, c.n, 'size128', c.out.w, c.out.h);
