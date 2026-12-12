// 成長盤のマス用アイコン14個をドット化して game/perks.png に書き出す（misc_assets.js と同じ切り分け・同じ変換）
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
const KEYS = ['blade','ember','crit','weak','guard','brew','heart','start','purse','discount','combo','bond','line','start0'];
const figs = [];
for (const sh of ['icons_perkA', 'icons_perkB']) {
  let f = []; for (const gp of [4, 3, 5, 2, 6, 7, 1, 8, 10]) { f = clusters(REF + sh + '.png', gp); if (f.length === 7) break; }
  console.log(sh, f.length, f.map((x) => x.buf.w).join(' ')); if (f.length !== 7) throw new Error('split ' + sh);
  f.forEach((x) => figs.push(x));
}
const C = 44, strip = new P.Buf(C * KEYS.length, C);
figs.forEach((f, i) => { const s = 40 / Math.max(f.buf.w, f.buf.h), pl = L.palette(f.buf, 14);
  const b = L.pixelate(f.buf, Math.max(8, Math.round(f.buf.h * s)), pl), cell = new P.Buf(C, C), ox = Math.round((C - b.w) / 2), oy = Math.round((C - b.h) / 2);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = b.px[y * b.w + x]; if (c >>> 24) cell.pset(ox + x, oy + y, c); }
  const o = L.outline(cell, pl); for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) strip.px[y * strip.w + i * C + x] = o.px[y * C + x]; });
P.save(strip, OUT + 'perks.png'); P.save(strip.scaled(4), ART + '/preview/perks.png');
console.log(KEYS.join(','));
