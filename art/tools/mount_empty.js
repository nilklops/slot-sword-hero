// 誰も乗っていないスロット台: Codex の編集結果を、mount.png の1コマ目と同じ位置・大きさのドット絵にする
const ART = require('path').resolve(__dirname, '..');   // art/ フォルダ（どこに置いても動くように）
// 参考画像は 1コマ目の (62,39) から切り出して6倍にし、白い余白60を付けたもの
const L = require('./sprite_lib.js'), P = L.P, REF = ART + '/ref/', OUT = ART + '/../game/';
const src = P.removeBg(P.load(REF + 'mount_empty.png'), { tol: 40, erode: 1 });
for (let i = 0; i < src.px.length; i++) { const p = src.px[i]; if (!(p >>> 24)) continue; const [r, g, b] = P.unpack(p); if (r > 232 && g > 232 && b > 232) src.px[i] = 0; }   // 腕と胴の間に残った白を抜く
const RW = 109 * 6 + 120, RH = 162 * 6 + 120;               // 渡した参考画像の大きさ
const fit = P.resize(src, RW, RH);                          // Codex が横に伸ばした分を戻す
const pl = L.palette(fit, 20), small = L.pixelate(fit, Math.round(RH / 6), pl);
const frame = new P.Buf(320, 210), ox = 62 - 10, oy = 39 - 10;
for (let y = 0; y < small.h; y++) for (let x = 0; x < small.w; x++) { const c = small.px[y * small.w + x]; if (c >>> 24) frame.pset(ox + x, oy + y, c); }
const out = L.outline(frame, pl);
P.save(out, OUT + 'op_mount_empty.png');
console.log('size', small.w, small.h);
