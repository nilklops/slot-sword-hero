// 敵: 待機・攻撃・被弾の3ポーズ → ドット化 → 5コマ（待機2・タメ・攻撃・被弾）
const ART = require('path').resolve(__dirname, '..');   // art/ フォルダ（どこに置いても動くように）
const L = require('./sprite_lib.js'), P = L.P, REF = ART + '/ref/';
// id, 元絵, 待機の高さ（ドット）, 浮いている高さ
const LIST = [['slime', 'slime', 84, 0], ['bat', 'bat', 86, 46], ['skull', 'shaman', 136, 0], ['goblin', 'goblin', 112, 0], ['ghost', 'wraith', 140, 10], ['knight', 'knight', 186, 0], ['lich', 'lich', 176, 0], ['demon', 'demon', 196, 0],
  /* 魔王の一族（掟ごとの最後の主） */ ['demon1', 'demon_brother', 172, 0], ['demon2', 'demon_sister', 140, 0], ['demon3', 'demon_uncle', 160, 0], ['demon4', 'demon_wife', 200, 0], ['demon5', 'demon_grandpa', 176, 0]];
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const W = 300, H = 230, GROUND = 220, CX = 180, out = {};
// 隣の絵と横に重なるシート用: つながった塊で切り分け、大きい3つを左から並べる
function blobs3(file) {
  const sh = P.removeBg(P.load(file), { tol: 40, erode: 2 }), W = sh.w, H = sh.h, lab = new Int32Array(W * H), out = [];
  for (let i = 0; i < W * H; i++) { if (!(sh.px[i] >>> 24) || lab[i]) continue;
    const id = out.length + 1, st = [i]; lab[i] = id; let L0 = W, R0 = 0, T0 = H, B0 = 0, n = 0;
    while (st.length) { const p = st.pop(), x = p % W, y = (p / W) | 0; n++; if (x < L0) L0 = x; if (x > R0) R0 = x; if (y < T0) T0 = y; if (y > B0) B0 = y;
      for (const q of [p - 1, p + 1, p - W, p + W]) { if (q < 0 || q >= W * H || lab[q] || !(sh.px[q] >>> 24)) continue; if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue; lab[q] = id; st.push(q); } }
    out.push({ id, L: L0, R: R0, T: T0, B: B0, n }); }
  return out.sort((a, b) => b.n - a.n).slice(0, 3).sort((a, b) => a.L - b.L).map((b) => { const c = new P.Buf(b.R - b.L + 1, b.B - b.T + 1);
    for (let y = b.T; y <= b.B; y++) for (let x = b.L; x <= b.R; x++) if (lab[y * W + x] === b.id) c.px[(y - b.T) * c.w + x - b.L] = sh.px[y * W + x]; return { buf: c, bottom: b.B }; });
}
for (const [id, file, tall, hover] of LIST) {
  if (ONLY && ONLY.indexOf(id) < 0) continue;
  let figs = []; for (const gp of [22, 1, 8, 14, 40, 70]) { figs = L.split(REF + 'enemy_' + file + '.png', 60, gp); if (figs.length === 3) break; }
  if (figs.length !== 3) figs = blobs3(REF + 'enemy_' + file + '.png');
  if (figs.length !== 3) { console.log(id, 'SPLIT FAILED', figs.length); continue; }
  const pl = L.palette(figs[0].buf, 24), f = tall / figs[0].buf.h, g = Math.max(...figs.map((x) => x.bottom));
  const mk = (fig) => { const b = L.pixelate(fig.buf, Math.round(fig.buf.h * f), pl); return { b, feet: hover ? Math.round(b.w / 2) : L.feetX(b, 6), lift: hover + (hover ? Math.round((g - fig.bottom) * f) : 0) }; };
  const POSE = { idle: mk(figs[0]), atk: mk(figs[1]), hurt: mk(figs[2]) };
  const frame = (key, o = {}) => { const p = POSE[key], b = p.b, buf = new P.Buf(W, H), bx = CX - p.feet + (o.dx || 0), by = GROUND - b.h - p.lift + (o.dy || 0), sq = o.sq || 0;
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = b.px[y * b.w + x]; if (c >>> 24) buf.pset(bx + x, by + y + Math.round(sq * (1 - y / b.h)), c); }
    return L.outline(buf, pl); };
  const all = { idle: [frame('idle'), frame('idle', hover ? { dy: -2 } : { sq: 2 })], pre: [frame('idle', { dx: 5, sq: 4 })], atk: [frame('atk', { dx: -8 })], hurt: [frame('hurt', { dx: 6 })] };
  L.exportAll('e_' + id, all, { W, H, GROUND, CX, cols: 5, seq: ['idle', 'idle', 'pre', 'atk', 'atk', 'idle', 'hurt', 'idle'], ms: { idle: [380, 380], pre: [200], atk: [110], hurt: [240] } });
  out[id] = { ch: POSE.idle.b.h + POSE.idle.lift, sizes: Object.keys(POSE).map((k) => POSE[k].b.w + 'x' + POSE[k].b.h).join(' ') };
}
console.log(JSON.stringify(out));
