// T('...') に渡した日本語と、HTML に直接書いた日本語を集めて JSON で出す
const fs = require('fs'); const acorn = require(process.argv[2]);
const JP = /[぀-ヿ一-鿿]/; const keys = new Map();
function add(k, where) { if (JP.test(k) && !keys.has(k)) keys.set(k, where); }
function scan(code, where) {
  const ast = acorn.parse(code, { ecmaVersion: 2022 });
  (function walk(n) { if (!n || typeof n.type !== 'string') return;
    if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'T' && n.arguments[0] && n.arguments[0].type === 'Literal') add(n.arguments[0].value, where);
    for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v); } })(ast);
}
for (const f of process.argv.slice(4)) {
  let s = fs.readFileSync(f, 'utf8');
  if (f.endsWith('.html')) {
    s.replace(/<script>\n([\s\S]*?)\n<\/script>/g, (m, b) => { scan(b, f + ':js'); return ''; });
    const markup = s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
    markup.replace(/>([^<]+)</g, (m, t) => { t = t.trim(); if (t) add(t, f + ':html'); return m; });
    markup.replace(/(?:aria-label|title)="([^"]+)"/g, (m, t) => { add(t, f + ':attr'); return m; });
  } else scan(s, f);
}
fs.writeFileSync(process.argv[3], JSON.stringify([...keys.keys()], null, 1));
console.log('keys', keys.size);
