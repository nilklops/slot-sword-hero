// 英語の訳し漏れを調べる: ゲームの日本語（T() に渡したものと HTML に書いたもの）が、すべて lang_en*.js にあるか
// 使い方: npm run i18n:check
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const root = path.resolve(__dirname, '..'), game = path.join(root, 'game'), tmp = path.join(require('os').tmpdir(), 'slotsword-keys.json');
execFileSync(process.execPath, [path.join(__dirname, 'i18n_keys.js'), require.resolve('acorn'), tmp, ...['index.html', 'rules.js', 'op.js'].map((f) => path.join(game, f))]);
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(game, 'lang_en.js'), 'utf8'), ctx); ctx.LANG_EN = ctx.LANG_EN || ctx.window.LANG_EN;
vm.runInContext(fs.readFileSync(path.join(game, 'lang_en_extra.js'), 'utf8'), ctx);
const en = ctx.LANG_EN || ctx.window.LANG_EN, keys = JSON.parse(fs.readFileSync(tmp, 'utf8')), miss = keys.filter((k) => !(k in en));
console.log('Japanese strings: ' + keys.length + ', missing English: ' + miss.length);
miss.forEach((k) => console.log('  ' + JSON.stringify(k)));
process.exit(miss.length ? 1 : 0);
