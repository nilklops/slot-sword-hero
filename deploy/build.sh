#!/bin/bash
# 公開用フォルダを作る: spike/ のゲーム本体 + 共有用の画像・アイコン。頭の title と meta を公開向けに差し替える
set -e
cd "$(dirname "$0")"
rm -rf public && mkdir -p public
cp ../spike/index.html ../spike/*.js ../spike/*.png public/
cp og.jpg apple-touch-icon.png favicon-32.png public/
python3 - <<'PY'
import re
p='public/index.html'; s=open(p,encoding='utf-8').read()
s=re.sub(r'<title>[^<]*</title>', '<title>スロット剣の勇者 | Slot Sword Hero</title>', s, count=1)
s=re.sub(r'<meta name="claude:search"[^>]*>\n?', '', s)
url='https://slot-sword-hero.nilklops.com/'
desc='勇者の剣がスロット台になった。ぐうたら息子が台に乗ったまま魔王を倒しにいく、ブラウザで遊べるスロット×ローグライク。1回15分ほど。日本語・English。'
head='''<meta name="description" content="%(d)s">
<link rel="canonical" href="%(u)s">
<meta property="og:type" content="website">
<meta property="og:site_name" content="nilklops products">
<meta property="og:title" content="スロット剣の勇者 | Slot Sword Hero">
<meta property="og:description" content="%(d)s">
<meta property="og:url" content="%(u)s">
<meta property="og:locale" content="ja_JP">
<meta property="og:locale:alternate" content="en_US">
<meta property="og:image" content="%(u)sog.jpg">
<meta property="og:image:secure_url" content="%(u)sog.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="スロット剣の勇者：スロット台に乗ったぐうたら息子と魔王">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="スロット剣の勇者 | Slot Sword Hero">
<meta name="twitter:description" content="%(d)s">
<meta name="twitter:image" content="%(u)sog.jpg">
<meta name="twitter:image:alt" content="スロット剣の勇者：スロット台に乗ったぐうたら息子と魔王">
<meta name="theme-color" content="#15121d">
<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
''' % {'d':desc,'u':url}
s=s.replace('<link rel="preconnect" href="https://fonts.googleapis.com">', head+'<link rel="preconnect" href="https://fonts.googleapis.com">',1)
open(p,'w',encoding='utf-8').write(s)
PY
cat > public/_headers <<'H'
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/*.png
  Cache-Control: public, max-age=86400
/*.jpg
  Cache-Control: public, max-age=86400
H
echo "built: $(ls public | wc -l) files, $(du -sh public | cut -f1)"
