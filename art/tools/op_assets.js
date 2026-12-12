// オープニングの素材: 登場物4つと背景3枚をドット化して game/ に書き出す
const ART = require('path').resolve(__dirname, '..');   // art/ フォルダ（どこに置いても動くように）
const L = require('./sprite_lib.js'), P = L.P, REF = ART + '/ref/', OUT = ART + '/../game/';
// 1) アイコン12個 → 44x44 のマスを横一列
// 隣とくっついたアイコンがあるので、列ではなく「つながった塊」で切り分ける
function blobs(file, minArea) {
  const sh = P.removeBg(P.load(file), { tol: 40, erode: 2 }), W = sh.w, H = sh.h, lab = new Int32Array(W * H), out = [];
  for (let i = 0; i < W * H; i++) { if (!(sh.px[i] >>> 24) || lab[i]) continue;
    const id = out.length + 1, st = [i]; lab[i] = id; let L0 = W, R0 = 0, T0 = H, B0 = 0, n = 0;
    while (st.length) { const p = st.pop(), x = p % W, y = (p / W) | 0; n++; if (x < L0) L0 = x; if (x > R0) R0 = x; if (y < T0) T0 = y; if (y > B0) B0 = y;
      for (const q of [p - 1, p + 1, p - W, p + W]) { if (q < 0 || q >= W * H || lab[q] || !(sh.px[q] >>> 24)) continue; if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue; lab[q] = id; st.push(q); } }
    out.push({ id, L: L0, R: R0, T: T0, B: B0, n }); }
  return out.filter((b) => b.n > minArea).sort((a, b) => a.L - b.L).map((b) => { const c = new P.Buf(b.R - b.L + 1, b.B - b.T + 1);
    for (let y = b.T; y <= b.B; y++) for (let x = b.L; x <= b.R; x++) if (lab[y * W + x] === b.id) c.px[(y - b.T) * c.w + x - b.L] = sh.px[y * W + x]; return { buf: c }; });
}
// 近い塊どうし（財布と落ちる金貨など）を1つのアイコンにまとめる: 絵を r ドット太らせてからつながりを調べる
function clusters(file, r) {
  const sh = P.removeBg(P.load(file), { tol: 40, erode: 2 }), W = sh.w, H = sh.h, m0 = new Uint8Array(W * H), m1 = new Uint8Array(W * H), m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) m0[i] = sh.px[i] >>> 24 ? 1 : 0;
  for (let y = 0; y < H; y++) { let run = 0; for (let x = 0; x < W + r; x++) { if (x < W && m0[y * W + x]) run = 2 * r + 1; if (run > 0 && x - r >= 0 && x - r < W) m1[y * W + x - r] = 1; run--; } }
  for (let x = 0; x < W; x++) { let run = 0; for (let y = 0; y < H + r; y++) { if (y < H && m1[y * W + x]) run = 2 * r + 1; if (run > 0 && y - r >= 0 && y - r < H) m[(y - r) * W + x] = 1; run--; } }
  const lab = new Int32Array(W * H), cl = [];
  for (let i = 0; i < W * H; i++) { if (!m[i] || lab[i]) continue;
    const id = cl.length + 1, st = [i]; lab[i] = id; let L0 = W, R0 = 0, T0 = H, B0 = 0, n = 0;
    while (st.length) { const p = st.pop(), x = p % W, y = (p / W) | 0; if (m0[p]) { n++; if (x < L0) L0 = x; if (x > R0) R0 = x; if (y < T0) T0 = y; if (y > B0) B0 = y; }
      for (const q of [p - 1, p + 1, p - W, p + W]) { if (q < 0 || q >= W * H || lab[q] || !m[q]) continue; if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue; lab[q] = id; st.push(q); } }
    cl.push({ id, L: L0, R: R0, T: T0, B: B0, n }); }
  return cl.filter((c) => c.n > 3000).sort((a, b) => a.L - b.L).map((c) => { const o = new P.Buf(c.R - c.L + 1, c.B - c.T + 1);
    for (let y = c.T; y <= c.B; y++) for (let x = c.L; x <= c.R; x++) if (lab[y * W + x] === c.id && m0[y * W + x]) o.px[(y - c.T) * o.w + x - c.L] = sh.px[y * W + x]; return { buf: o }; });
}

const ITEMS = [['op_mom', 100], ['op_sword', 134], ['op_sadsword', 92], ['op_oldslot', 96]];
let f = []; for (const gp of [6, 8, 10, 14, 18, 24, 30, 40]) { f = clusters(REF + 'op_cast.png', gp); if (f.length === 4) break; }
console.log('cast', f.length, f.map((x) => x.buf.w + 'x' + x.buf.h).join(' ')); if (f.length !== 4) throw new Error('split cast');
const meta = {};
f.forEach((x, i) => {
  const [name, h] = ITEMS[i], pl = L.palette(x.buf, 18);
  const b = L.pixelate(x.buf, h, pl), pad = 2, cell = new P.Buf(b.w + pad * 2, b.h + pad * 2);
  for (let y = 0; y < b.h; y++) for (let x2 = 0; x2 < b.w; x2++) { const c = b.px[y * b.w + x2]; if (c >>> 24) cell.pset(pad + x2, pad + y, c); }
  const o = L.outline(cell, pl);
  if (name === 'op_sword') {
    // 剣と台座を分ける: 下から見て幅の広い行が続く所が台座
    const W = o.w, H = o.h, wid = (y) => { let n = 0; for (let x2 = 0; x2 < W; x2++) if (o.px[y * W + x2] >>> 24) n++; return n; };
    let top = H - 1; while (top > 0 && wid(top - 1) > W * 0.55) top--;
    const ped = new P.Buf(W, H - top), sw = new P.Buf(W, top);
    for (let y = top; y < H; y++) for (let x2 = 0; x2 < W; x2++) ped.px[(y - top) * W + x2] = o.px[y * W + x2];
    for (let y = 0; y < top; y++) for (let x2 = 0; x2 < W; x2++) sw.px[y * W + x2] = o.px[y * W + x2];
    // 剣は一番大きな塊だけ残す（光の筋を消す）
    const lab = new Int32Array(sw.w * sw.h); let best = 0, bestN = 0, id = 0;
    for (let i = 0; i < lab.length; i++) { if (!(sw.px[i] >>> 24) || lab[i]) continue; id++; let n = 0; const st = [i]; lab[i] = id;
      while (st.length) { const p = st.pop(); n++; const px = p % sw.w; for (const q of [p - 1, p + 1, p - sw.w, p + sw.w]) { if (q < 0 || q >= lab.length || lab[q] || !(sw.px[q] >>> 24)) continue; if ((q === p - 1 && px === 0) || (q === p + 1 && px === sw.w - 1)) continue; lab[q] = id; st.push(q); } }
      if (n > bestN) { bestN = n; best = id; } }
    for (let i = 0; i < lab.length; i++) if (lab[i] !== best) sw.px[i] = 0;
    // 台座に刺さっている部分（下6行）は台座の上に重ねるので、台座側の同じ場所はそのまま
    P.save(ped, OUT + 'op_pedestal.png'); P.save(P.trim(sw, 0), OUT + 'op_sword.png');
    meta.pedestal = [ped.w, ped.h]; meta.sword = [P.trim(sw, 0).w, P.trim(sw, 0).h]; meta.cut = top;
  } else { P.save(o, OUT + name + '.png'); meta[name] = [o.w, o.h]; }
});
for (const n of ['hut', 'house', 'hill']) {
  const im = P.load(REF + 'op_bg_' + n + '.png'), h = 240, w = Math.round(im.w * h / im.h);
  P.save(P.quantize(P.resize(im, w, h), 24, { dither: true }).buf, OUT + 'op_' + n + '.png'); meta[n] = [w, h];
}
console.log(JSON.stringify(meta));
// 博打小屋の客: じいさん（しゃべる）、後ろ姿の商人、後ろ姿のフードの男、給仕
{
  const PAT = [['op_oldman', 84], ['op_merchant', 86], ['op_hood', 76], ['op_barmaid', 84]];
  let g = []; for (const gp of [6, 8, 10, 14, 18, 24, 30, 40]) { g = clusters(REF + 'op_patrons.png', gp); if (g.length === 4) break; }
  console.log('patrons', g.length, g.map((x) => x.buf.w + 'x' + x.buf.h).join(' ')); if (g.length !== 4) throw new Error('split patrons');
  g.forEach((x, i) => { const [name, h] = PAT[i], pl = L.palette(x.buf, 18), b = L.pixelate(x.buf, h, pl), cell = new P.Buf(b.w + 4, b.h + 4);
    for (let y = 0; y < b.h; y++) for (let x2 = 0; x2 < b.w; x2++) { const c = b.px[y * b.w + x2]; if (c >>> 24) cell.pset(2 + x2, 2 + y, c); }
    const o = L.outline(cell, pl); P.save(o, OUT + name + '.png'); console.log(name, o.w, o.h); });
}
