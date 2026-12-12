# 魔王の一族: e_demon.png の赤い肌と服の色相を回して5人分の色違いを作る。金の冠や飾りはそのまま
import colorsys, sys
from PIL import Image
spike = sys.argv[1]
src = Image.open(spike + '/e_demon.png').convert('RGBA')
# (名前, 色相の回転, 彩度の倍率, 明るさの倍率)
CLAN = [('demon1', 0.60, 1.0, 1.0),   # 弟: 青
        ('demon2', 0.78, 1.0, 1.05),  # 姉: 紫
        ('demon3', 0.30, 0.9, 0.95),  # 父: 緑
        ('demon4', 0.90, 0.8, 1.15),  # 母: 桃
        ('demon5', 0.0, 0.15, 0.8)]   # 大魔王: 灰と黒
W, H = src.size; px = src.load()
for name, rot, sm, vm in CLAN:
    out = src.copy(); q = out.load()
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if not a: continue
            h, s, v = colorsys.rgb_to_hsv(r/255, g/255, b/255)
            gold = 0.08 < h < 0.17 and s > 0.45 and v > 0.55
            if gold or s < 0.12: continue
            h = (h + rot) % 1.0; s = min(1, s * sm); v = min(1, v * vm)
            rr, gg, bb = colorsys.hsv_to_rgb(h, s, v)
            q[x, y] = (int(rr*255), int(gg*255), int(bb*255), a)
    out.save(spike + '/e_%s.png' % name, optimize=True)
print('ok')
