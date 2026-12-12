# スロット剣の勇者 / Slot Sword Hero

勇者の剣がスロット台になった。ぐうたら息子が台に乗ったまま魔王を倒しにいく、ブラウザで遊べるスロット×ローグライク。

- 遊ぶ: https://slot-sword-hero.nilklops.com/
- 縦長のスマホ向け。1回15分ほど。日本語・English。

## フォルダ

| 場所 | 中身 |
|---|---|
| `spike/` | ゲーム本体。`index.html`（画面と進行）、`rules.js`（決まり）、`op.js`（オープニングとエンディング）、`i18n.js` と `lang_en*.js`（英語）、絵 |
| `deploy/` | 公開用。`build.sh` が `spike/` から `public/` を作り、`wrangler deploy` で Cloudflare に出す |
| `art/ref/` | 絵の元にした下絵 |
| `art/tools/` | 下絵からドット絵の並び（スプライト）を作る道具 |
| `art/out/` | 作ったスプライト |
| `tools/` | 日本語の文字列を `T()` で包む・集める道具 |

## 手元で遊ぶ

`spike/` を静的サーバーで開く（例: `python3 -m http.server -d spike`）。

## 公開

```
deploy/build.sh
cd deploy && wrangler deploy
```
