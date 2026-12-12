# スロット剣の勇者 / Slot Sword Hero

![スロット剣の勇者](deploy/og.jpg)

勇者の剣がスロット台になった。ぐうたら息子が台に乗ったまま魔王を倒しにいく、ブラウザで遊べる**スロット×デッキ構築型ローグライト**です。

The hero's sword turned into a slot machine — and the hero's lazy son rides it, still sitting, all the way to the Demon King. A **slot-machine deckbuilding roguelite** for the browser.

- **遊ぶ / Play:** https://slot-sword-hero.nilklops.com/
- 縦長のスマホ向け。1回15分ほど。日本語・English。
- Made for portrait phones. About 15 minutes a run. Japanese and English.

## どんなゲーム / What it is

- リールを回し、そろった絵柄（剣・炎・斧・盾・薬・金貨・7…）で戦う。
- 金貨で絵柄を買い足し、入れ替え、リールを自分の「デッキ」として育てる。
- 地図、敵、お店は毎回ちがう。倒れたら最初から。母の差し入れや持ち越す絵柄で、少しずつ次に残る。
- 掟（難易度）を上げると、最後の主が魔王の一族に代わる。倒すとスロット仲間になり、全員そろうと真エンディング。

- Spin the reels and fight with the symbols that line up (sword, fire, axe, shield, potion, coin, 7…).
- Buy, swap and level symbols to build your reels like a deck.
- Maps, enemies and shops change every run. Fall and you start over — but Mom's care packages and one carried-over symbol help a little each time.
- Raise the Law (difficulty) and the final boss becomes one of the Demon King's family. Beat them to make a slot buddy; collect all six for the true ending.

## 手元で動かす / Run locally

ビルドは要りません。`game/` を静的サーバーで開くだけです。 No build step — just serve `game/`.

```sh
npm start            # = python3 -m http.server 8000 -d game
# open http://localhost:8000/
```

## フォルダ / Layout

| Path | 中身 / Contents |
|---|---|
| `game/` | ゲーム本体。The game itself. `index.html`（画面と進行 / screens and flow）、`rules.js`（決まり、描画なし。node でも動く / rules only, also runs in node）、`op.js`（オープニングとエンディング / opening and endings）、`i18n.js` + `lang_en*.js`（英語 / English）、`*.png` |
| `art/ref/` | 絵の元にした下絵 / base drawings |
| `art/tools/` | 下絵からドット絵のスプライトを作る道具 / scripts that turn the drawings into pixel-art sprite sheets |
| `art/out/` | 作ったスプライト / generated sprite sheets |
| `tools/` | 日本語を `T()` で包む・集める・訳し漏れを調べる道具 / i18n helpers |
| `deploy/` | 公開用（Cloudflare Workers の静的配信）/ deployment to Cloudflare Workers static assets |

## 翻訳 / Translation

画面の文字は日本語を鍵にして `T('日本語')` で引きます。英語は `game/lang_en.js` と `game/lang_en_extra.js` にあります。

Text is looked up by its Japanese source with `T('…')`. English lives in `game/lang_en.js` and `game/lang_en_extra.js`. To find missing translations:

```sh
npm install
npm run i18n:check
```

## 絵を作り直す / Rebuilding the art

```sh
cd art/tools
node enemy_anim.js          # 敵 / enemies   (ONLY=demon1,demon2 to pick some)
node misc_assets.js         # 絵柄と背景 / symbols and backgrounds
node op_assets.js           # オープニングの素材 / opening assets
```

出力は `art/out/` または `game/` に入ります。確認用の画像は `art/preview/` に出ます（git には入れていません）。
Output goes to `art/out/` or `game/`; preview sheets go to `art/preview/` (not committed).

## 公開 / Deploy

```sh
npm run deploy       # deploy/build.sh → wrangler deploy
```

`deploy/wrangler.jsonc` のドメイン（`slot-sword-hero.nilklops.com`）は、fork したら自分のものに変えてください。
If you fork, change the domain in `deploy/wrangler.jsonc` to your own.

## ライセンス / License

[MIT](LICENSE) — プログラムも、絵・文章・翻訳も。 Code, art, text and translations alike.

使わせてもらっているものは [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) に。 Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
