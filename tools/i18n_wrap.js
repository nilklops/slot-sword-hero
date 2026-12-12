// 日本語の文字列リテラルを T('...') で包む。HTML の場合は <script> の中だけ。
// 使い方: node i18n_wrap.js <acorn.js> <file> [--dry]
const fs = require('fs');
const acorn = require(process.argv[2]);
const file = process.argv[3], dry = process.argv.includes('--dry');
const JP = /[぀-ヿ一-鿿！-｠]/;
let src = fs.readFileSync(file, 'utf8');
function wrapJs(code) {
  const ast = acorn.parse(code, { ecmaVersion: 2022, sourceType: 'script', allowHashBang: true });
  const hits = [], skipped = [];
  (function walk(n, parent, key) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'Literal' && typeof n.value === 'string' && JP.test(n.value)) {
      const isKey = parent && parent.type === 'Property' && key === 'key';
      const inT = parent && parent.type === 'CallExpression' && parent.callee.type === 'Identifier' && parent.callee.name === 'T';
      if (isKey) skipped.push(n.raw); else if (!inT) hits.push(n);
    }
    for (const k of Object.keys(n)) {
      if (k === 'type' || k === 'start' || k === 'end') continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach((c) => walk(c, n, k)); else if (v && typeof v.type === 'string') walk(v, n, k);
    }
  })(ast, null, null);
  hits.sort((a, b) => b.start - a.start);
  for (const h of hits) code = code.slice(0, h.start) + 'T(' + code.slice(h.start, h.end) + ')' + code.slice(h.end);
  return { code, n: hits.length, skipped };
}
let total = 0, skippedAll = [];
if (file.endsWith('.html')) {
  src = src.replace(/(<script>\n)([\s\S]*?)(\n<\/script>)/g, (m, a, body, c) => { const r = wrapJs(body); total += r.n; skippedAll.push(...r.skipped); return a + r.code + c; });
} else { const r = wrapJs(src); src = r.code; total = r.n; skippedAll = r.skipped; }
console.log(file, 'wrapped', total, 'skipped keys', skippedAll.length, skippedAll.slice(0, 10).join(' '));
if (!dry) fs.writeFileSync(file, src);
