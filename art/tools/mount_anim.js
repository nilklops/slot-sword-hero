// 生きたスロット台と乗っている主人公: ポーズ絵 → ドット化 → コマを並べる
const ART = require('path').resolve(__dirname, '..');   // art/ フォルダ（どこに置いても動くように）
const L = require('./sprite_lib.js'), P = L.P, REF = ART + '/ref/';
const walk = L.split(REF + 'mount_walk_sheet.png'), act = L.split(REF + 'mount_action_sheet.png', 60, 1), skl = L.split(REF + 'mount_skill_sheet.png'), msc = L.split(REF + 'mount_misc_sheet.png');
console.log('skill', skl.map((f) => f.buf.w + 'x' + f.buf.h).join(' '), '| misc', msc.map((f) => f.buf.w + 'x' + f.buf.h).join(' '));
console.log('figs', walk.length, act.length, walk.map((f) => f.buf.w + 'x' + f.buf.h).join(' '), '|', act.map((f) => f.buf.w + 'x' + f.buf.h).join(' '));
const pl = L.palette(act[0].buf, 24);
const TALL = +(process.env.TALL || 160), fW = TALL / walk[1].buf.h, fA = TALL / act[0].buf.h;
// 追加のシートは絵の中の大きさが違うので、主人公の頭の幅でそろえる
const hwA = L.headW(act[0].buf), fS = fA * hwA / L.headW(skl[0].buf), fM = fA * hwA / L.headW(msc[1].buf);
const gM = Math.max(...msc.map((x) => x.bottom));
const mk = (fig, f, ground) => { const b = L.pixelate(fig.buf, Math.round(fig.buf.h * f), pl); return { b, feet: L.feetX(b), lift: ground ? Math.round((ground - fig.bottom) * f) : 0 }; };
const POSE = { w1: mk(walk[0], fW), w2: mk(walk[1], fW), w3: mk(walk[2], fW), w4: mk(walk[3], fW), idle: mk(act[0], fA), wind: mk(act[1], fA), slash: mk(act[2], fA), hit: mk(act[3], fA),
  lever: mk(skl[0], fS), fire: mk(skl[1], fS), shield: mk(skl[2], fS), axe: mk(skl[3], fS), potion: mk(msc[0], fM), coin: mk(msc[1], fM), joy: mk(msc[2], fM, gM), curse: mk(msc[3], fM) };
for (const k of ['w1', 'w2', 'w3', 'w4']) POSE[k].feet = 46;      // 歩きは片足立ちのコマがあるので、体の左端でそろえる
const W = 320, H = 210, GROUND = 200, CX = 110;
function frame(key, o = {}) {
  const p = POSE[key], b = p.b, buf = new P.Buf(W, H), bx = CX - p.feet + (o.dx || 0), by = GROUND - b.h - p.lift + (o.dy || 0);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = b.px[y * b.w + x]; if (!(c >>> 24)) continue; const sq = o.breathe || 0, yy = y < b.h * 0.8 ? y + Math.round(sq * (1 - y / (b.h * 0.8))) : y; buf.pset(bx + x, by + yy, c); }   // 上ほど大きく沈める（縮み）
  return L.outline(buf, pl);
}
// [ポーズ, ずらし, 表示時間ms]。タメ（構えを長く）→ 一瞬で振る → 振り切りで止める、の順に時間を配る。hit は当たる瞬間のコマ
const ANIM = {
  idle: [['idle', {}, 260], ['idle', {}, 260], ['idle', { breathe: 1 }, 260], ['idle', { breathe: 1 }, 260]],
  walk: [['w1', {}, 70], ['w2', {}, 70], ['w3', {}, 70], ['w4', {}, 70]],
  attack: [['wind', { dx: -2 }, 80], ['wind', { dx: -6, breathe: 2 }, 170], ['slash', { dx: 9 }, 45], ['slash', { dx: 12 }, 190], ['idle', { dx: 3 }, 70]],
  hurt: [['hit', { dx: -5 }, 60], ['hit', { dx: -9 }, 210], ['idle', { dx: -3 }, 80]],
  lever: [['idle', { breathe: 1 }, 50], ['lever', { dy: -1 }, 70], ['lever', { dy: 2 }, 150], ['lever', {}, 60]],
  fire: [['idle', { dx: -2, breathe: 2 }, 80], ['wind', { dx: -5, breathe: 3 }, 180], ['fire', { dx: 5 }, 60], ['fire', { dx: 8 }, 90], ['fire', { dx: 6 }, 130], ['idle', { dx: 2 }, 60]],
  shield: [['idle', { breathe: 3 }, 90], ['shield', { dx: 4 }, 50], ['shield', { dx: -1 }, 170], ['shield', {}, 80]],
  axe: [['wind', { dx: -4 }, 90], ['wind', { dx: -7, dy: -2, breathe: 2 }, 210], ['axe', { dx: 9, dy: -4 }, 40], ['axe', { dx: 11, dy: 1 }, 210], ['axe', { dx: 9 }, 70], ['idle', { dx: 3 }, 60]],
  potion: [['idle', { breathe: 2 }, 90], ['potion', { dy: -1 }, 110], ['potion', { dy: 1 }, 170], ['potion', {}, 100]],
  coin: [['idle', { dx: -3, breathe: 3 }, 160], ['coin', { dx: 3 }, 50], ['coin', { dx: 6 }, 150], ['coin', { dx: 4 }, 80], ['idle', { dx: 1 }, 60]],
  joy: [['idle', { breathe: 4 }, 150], ['joy', { dy: 12 }, 50], ['joy', { dy: -4 }, 150], ['joy', { dy: 2 }, 70], ['joy', { dy: 12 }, 60]],
  curse: [['curse', {}, 110], ['curse', { dy: 1 }, 110], ['curse', {}, 110], ['curse', { dy: 1 }, 110]],
};
const HIT = { attack: 2, fire: 2, shield: 1, axe: 2, potion: 1, coin: 1 };
const all = {}; for (const k in ANIM) all[k] = ANIM[k].map(([p, o]) => frame(p, o));
const meta = L.exportAll('mount', all, { W, H, GROUND, CX, cols: 5, ms: Object.fromEntries(Object.keys(ANIM).map((k) => [k, ANIM[k].map((f) => f[2])])), seq: ['idle', 'walk', 'walk', 'lever', 'idle', 'attack', 'idle', 'axe', 'idle', 'fire', 'idle', 'shield', 'idle', 'potion', 'idle', 'coin', 'idle', 'joy', 'idle', 'curse', 'idle', 'hurt', 'idle'] });
let mx=0,mn=W; for(const k in all) all[k].forEach((f)=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(f.px[y*W+x]>>>24){if(x>mx)mx=x;if(x<mn)mn=x;}}); console.log('xrange',mn,mx,'scales',fA.toFixed(3),fS.toFixed(3),fM.toFixed(3));
for (const k in ANIM) { meta.anims[k].ms = ANIM[k].map((f) => f[2]); if (k in HIT) meta.anims[k].hit = ANIM[k].slice(0, HIT[k]).reduce((a, f) => a + f[2], 0); }
require('fs').writeFileSync(ART + '/out/mount.json', JSON.stringify(meta));
console.log(JSON.stringify(meta), Object.keys(POSE).map((k) => k + ':' + POSE[k].b.w + 'x' + POSE[k].b.h + '@' + POSE[k].feet).join(' '));
