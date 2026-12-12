/* 言語の切り替え。画面の言葉は日本語を鍵にして、英語の表（lang_en.js の LANG_EN）から引く。
   表にない言葉は日本語のまま出る。{n} のような差し込みにも対応する。 */
(function (g) {
  var lang = 'ja';
  try { lang = localStorage.getItem('slotsword.lang') || ''; } catch (e) {}
  if (lang !== 'ja' && lang !== 'en') lang = /^ja\b/i.test(navigator.language || '') ? 'ja' : 'en';
  var EN = g.LANG_EN || {}, JP = /[぀-ヿ一-鿿]/;
  g.__i18nMiss = {};
  function T(s, v) {
    var r = s;
    if (lang === 'en' && typeof s === 'string') { if (EN[s] != null) r = EN[s]; else if (JP.test(s)) g.__i18nMiss[s] = 1; }
    if (v) r = String(r).replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; });
    return r;
  }
  /* HTML に直接書いた文字（ボタンや見出し）を訳す。前後の空白は残す */
  function translateDom(root) {
    if (lang === 'ja') return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, list = [];
    while ((n = w.nextNode())) if (JP.test(n.nodeValue) && !(n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName))) list.push(n);
    list.forEach(function (t) { var m = t.nodeValue.match(/^(\s*)([\s\S]*?)(\s*)$/); t.nodeValue = m[1] + T(m[2]) + m[3]; });
    Array.prototype.forEach.call(root.querySelectorAll('[aria-label],[title]'), function (el) {
      ['aria-label', 'title'].forEach(function (a) { var v = el.getAttribute(a); if (v && JP.test(v)) el.setAttribute(a, T(v)); });
    });
  }
  g.T = T; g.LANG = lang; g.translateDom = translateDom;
  g.setLang = function (l) { try { localStorage.setItem('slotsword.lang', l); } catch (e) {} location.reload(); };
  document.documentElement.lang = lang;
})(window);
