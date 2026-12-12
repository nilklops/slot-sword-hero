// 奥側の体（腕とスロットなし）を同じ縮尺・同じ色表でドット化し、元のドット絵と重ねて位置を確かめる
const ART = require('path').resolve(__dirname, '..');   // art/ フォルダ（どこに置いても動くように）
const { P, cut, mixed, mixedFrom, loadCut } = require('./hero_base.js');
const full = mixed(128).plain;
const bodyCut = loadCut(ART + '/ref/hero_body.png');
const h2 = Math.round(bodyCut.h * 128 / cut.h);
const body = mixedFrom(bodyCut, h2).plain;
const W = Math.max(full.w, body.w) + 4, H = Math.max(full.h, body.h) + 4;
function on(b, dx = 0, dy = 0) { const o = new P.Buf(W, H); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = b.px[y * b.w + x]; if (c >>> 24) o.pset(x + dx, y + dy, c); } return o; }
const over = on(body); for (let y = 0; y < full.h; y++) for (let x = 0; x < full.w; x++) { const c = full.px[y * full.w + x]; if (c >>> 24 && (x + y) % 2) over.pset(x, y, c); }
const refSmall = P.resize(bodyCut, Math.round(bodyCut.w * 390 / bodyCut.h), 390);
P.save(P.sheet([{ buf: refSmall, label: 'body ref' }, { buf: on(full).scaled(3), label: 'full' }, { buf: on(body).scaled(3), label: 'body' }, { buf: over.scaled(3), label: 'overlay' }]), ART + '/preview/hero_layers.png');
console.log('cut', cut.w, cut.h, 'bodyCut', bodyCut.w, bodyCut.h, 'full', full.w, full.h, 'body', body.w, body.h);
