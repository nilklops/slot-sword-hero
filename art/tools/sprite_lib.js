// 共通: ポーズ絵のシートを切り分け、色表を作り、ドット化する（線はくっきり・面はディザリング）
const ART = require('path').resolve(__dirname, '..');   // art/ フォルダ（どこに置いても動くように）
const _fs = require('fs'); ['preview', 'out'].forEach((d) => _fs.mkdirSync(ART + '/' + d, { recursive: true }));   // 出力先がなければ作る
const P = require(process.env.CODIXEL || './vendor/codixel/pixel.js');   // codixel（MIT, github.com/mankidev/codixel）を同梱
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
function split(file, minW = 60, gap = 22) {
  const sh = P.removeBg(P.load(file), { tol: 40, erode: 1 });
  const has = new Uint8Array(sh.w);
  for (let x = 0; x < sh.w; x++) for (let y = 0; y < sh.h; y++) if (sh.px[y * sh.w + x] >>> 24) { has[x] = 1; break; }
  const spans = []; let st = -1;                                     // 炎や金貨のような離れた小片は、すき間が狭ければ同じ体にまとめる
  for (let x = 0; x <= sh.w; x++) { const on = x < sh.w && has[x]; if (on && st < 0) st = x; if (!on && st >= 0) { const l = spans[spans.length - 1]; if (l && st - l[1] < gap) l[1] = x; else spans.push([st, x]); st = -1; } }
  const figs = spans.filter(([a, b]) => b - a > minW).map(([a, b]) => P.crop(sh, a, 0, b - a, sh.h));
  return figs.map((f) => { let T = f.h, B = 0; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.px[y * f.w + x] >>> 24) { if (y < T) T = y; if (y > B) B = y; }
    const c = P.crop(f, 0, T, f.w, B - T + 1);
    // 腕や脚に囲まれて残った真っ白な背景を消す（リールや歯はクリーム色なので残る）
    for (let i = 0; i < c.px.length; i++) { const p = c.px[i]; if (!(p >>> 24)) continue; const [r, g, b] = P.unpack(p); if (r > 244 && g > 244 && b > 244) c.px[i] = 0; }
    return { buf: c, bottom: B }; });
}
function palette(src, n) { const pal = P.quantize(src, n, { dither: false }).palette.map((c) => (typeof c === 'number' ? P.unpack(c) : c)); return { pal, sorted: pal.slice().sort((a, b) => lum(a) - lum(b)) }; }
function pixelate(src, h, pl) {
  const w = Math.round(src.w * h / src.h), n = pl.pal.length;
  const C = P.resize(P.quantize(src, n, { palette: pl.pal, dither: false }).buf, w, h, { mode: true });
  const D = P.quantize(P.resize(src, w, h), n, { palette: pl.pal, dither: true }).buf;
  const out = new P.Buf(w, h);
  for (let i = 0; i < out.px.length; i++) { const c = C.px[i], d = D.px[i]; if (!(c >>> 24)) continue; out.px[i] = (lum(P.unpack(c)) < 62 || !(d >>> 24)) ? c : d; }
  return P.smoothEdge(P.cleanup(out, { tol: 20 }));
}
function feetX(b, rows = 5) { let L = b.w, R = 0; for (let y = b.h - rows; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.px[y * b.w + x] >>> 24) { if (x < L) L = x; if (x > R) R = x; } return Math.round((L + R) / 2); }
function outline(buf, pl) { const s = P.selout(buf, pl.sorted[1], pl.sorted[0]), out = new P.Buf(buf.w, buf.h); for (let y = 0; y < buf.h; y++) for (let x = 0; x < buf.w; x++) out.px[y * buf.w + x] = s.px[(y + 1) * s.w + x + 1]; return out; }
// コマ一覧の確認画像・GIF・ゲーム用の横一列画像と内訳を書き出す
function exportAll(name, all, o) {
  const { W, H, GROUND, CX } = o, dir = ART + '/';
  const onG = (fr) => { const b = new P.Buf(W, H); b.rect(0, 0, W, H, [28, 25, 38]); b.rect(0, GROUND + 1, W, H, [42, 38, 54]); for (let i = 0; i < fr.px.length; i++) if (fr.px[i] >>> 24) b.px[i] = fr.px[i]; return b; };
  const rows = []; for (const k in all) all[k].forEach((f, i) => rows.push({ buf: onG(f).scaled(2), label: k + ' ' + (i + 1) }));
  P.save(P.sheet(rows, { cols: o.cols || 5 }), dir + 'preview/' + name + '_all.png');
  const names = o.seq || Object.keys(all), seq = names.reduce((a, k) => a.concat(all[k]), []).map(onG);
  const delay = o.ms ? names.reduce((a, k) => a.concat(o.ms[k]), []) : (o.delay || 130);
  require('fs').writeFileSync(dir + 'preview/' + name + '_all.gif', Buffer.from(P.gif(seq, { delay, scale: 3, loop: 0 })));
  const order = Object.keys(all), flat = [].concat(...order.map((k) => all[k])), strip = new P.Buf(W * flat.length, H);
  flat.forEach((f, i) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) strip.px[y * strip.w + i * W + x] = f.px[y * W + x]; });
  P.save(strip, dir + 'out/' + name + '.png');
  let at = 0; const meta = { w: W, h: H, ground: GROUND, cx: CX, anims: {} }; order.forEach((k) => { meta.anims[k] = { from: at, n: all[k].length }; at += all[k].length; });
  require('fs').writeFileSync(dir + 'out/' + name + '.json', JSON.stringify(meta)); return meta;
}
function headW(b, top = 0.22) { let m = 0; for (let y = 0; y < Math.floor(b.h * top); y++) { let L = -1, R = -1; for (let x = 0; x < b.w; x++) if (b.px[y * b.w + x] >>> 24) { if (L < 0) L = x; R = x; } if (R - L > m) m = R - L; } return m; }
module.exports = { P, lum, headW, split, palette, pixelate, feetX, outline, exportAll };
